// hooks/useClientChat.ts — Client-side Socket.IO hook
import { useState, useEffect, useCallback, useRef } from 'react';
import io, { Socket } from 'socket.io-client';
import BASE_URL from '../../../config';
import * as chatApi from '../services/chatApi';
import type { Conversation, Message } from '../services/chatApi';

interface TypingState {
  [conversationId: string]: {
    [userId: string]: { userId: string; userModel: string };
  };
}

export default function useClientChat(isAuthenticated: boolean) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [typingUsers, setTypingUsers] = useState<TypingState>({});
  const [agentOnline, setAgentOnline] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTypingRef = useRef(false);
  const conversationIdRef = useRef<string | null>(null);

  // Initialize socket
  useEffect(() => {
    if (!isAuthenticated) return;

    const token = localStorage.getItem('jwt_token');
    const socket = io(BASE_URL, {
      auth: { token },
      transports: ['websocket', 'polling']
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      const clientData = localStorage.getItem('user');
      if (clientData) {
        try {
          const client = JSON.parse(clientData);
          socket.emit('register', client.clientId);
        } catch (e) {
          // ignore parse error
        }
      }

      // Re-join conversation room on reconnect (new socket ID = lost room membership)
      if (conversationIdRef.current) {
        socket.emit('chat:join', { conversationId: conversationIdRef.current });
      }
    });

    socket.on('chat:new_message', ({ message }: { message: Message; conversationId: string }) => {
      setMessages(prev => {
        if (prev.some(m => m._id === message._id)) return prev;
        return [...prev, message];
      });
    });

    socket.on('chat:message_updated', ({ message: updated }: { message: Message; conversationId: string }) => {
      setMessages(prev => prev.map(m => m._id === updated._id ? updated : m));
    });

    socket.on('chat:typing', ({ conversationId, userId, userModel, isTyping }: any) => {
      setTypingUsers(prev => {
        const key = `${userId}`;
        if (isTyping) {
          return { ...prev, [conversationId]: { ...prev[conversationId], [key]: { userId, userModel } } };
        } else {
          const convTyping = { ...prev[conversationId] };
          delete convTyping[key];
          return { ...prev, [conversationId]: convTyping };
        }
      });
    });

    socket.on('chat:conversation_updated', ({ conversation: updated }: { conversation: Conversation }) => {
      setConversation(prev => prev?._id === updated._id ? { ...prev, ...updated } : prev);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated]);

  // Load an existing conversation (resume) or create a new one
  const loadConversation = useCallback(async (conv: Conversation) => {
    setConversation(conv);
    conversationIdRef.current = conv._id;

    // Join socket room
    socketRef.current?.emit('chat:join', { conversationId: conv._id });

    // Fetch messages
    setLoadingMessages(true);
    try {
      const msgRes = await chatApi.fetchMessages(conv._id, { limit: 50 });
      setMessages(msgRes.data.messages || []);
      setHasMore(msgRes.data.hasMore || false);

      // Mark read
      const msgs = msgRes.data.messages || [];
      if (msgs.length > 0) {
        await chatApi.markRead(conv._id, msgs[msgs.length - 1]._id);
      }
    } catch (err) {
      console.error('Error loading messages:', err);
    } finally {
      setLoadingMessages(false);
    }

    // Check if agent is assigned
    setAgentOnline(!!conv.assignedAgent);
  }, []);

  // Auto-resume: on mount, check for existing non-resolved conversation
  useEffect(() => {
    if (!isAuthenticated || conversation) return;

    const autoResume = async () => {
      try {
        // 'support' only — the bubble is the Cardnd support channel. Resuming into
        // an agency thread here would hijack the bot flow and the composer.
        const myRes = await chatApi.fetchMyConversations('support');
        const activeConvo = myRes.data.find(
          (c: Conversation) => c.status !== 'resolved' && c.status !== 'archived'
        );
        if (activeConvo) {
          await loadConversation(activeConvo);
        }
      } catch (_err) {
        // GET failed — try POST which handles find-or-create
        try {
          const res = await chatApi.createConversation();
          const conv: Conversation = res.data;
          if (conv.status !== 'resolved' && conv.status !== 'archived') {
            await loadConversation(conv);
          }
        } catch {
          // Silently fail — user can manually start conversation
        }
      }
    };

    autoResume();
  }, [isAuthenticated, conversation, loadConversation]);

  // Start or resume conversation (called when user clicks the bubble)
  const startConversation = useCallback(async () => {
    setLoading(true);
    try {
      // POST handles find-or-create: returns existing active conversation or creates new one
      const res = await chatApi.createConversation();
      await loadConversation(res.data);
    } catch (err) {
      console.error('Error starting conversation:', err);
    } finally {
      setLoading(false);
    }
  }, [loadConversation]);

  // Load older messages
  const loadMoreMessages = useCallback(async () => {
    if (!conversation || !hasMore || loadingMessages) return;

    setLoadingMessages(true);
    try {
      const oldestMsg = messages[0];
      const res = await chatApi.fetchMessages(conversation._id, {
        before: oldestMsg?._id,
        limit: 50
      });
      setMessages(prev => [...(res.data.messages || []), ...prev]);
      setHasMore(res.data.hasMore || false);
    } catch (err) {
      console.error('Error loading more messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  }, [conversation, hasMore, loadingMessages, messages]);

  // Send message
  const handleSendMessage = useCallback(async (content: string) => {
    if (!conversation || !content.trim()) return;

    try {
      const res = await chatApi.sendMessage(conversation._id, content);
      setMessages(prev => {
        if (prev.some(m => m._id === res.data._id)) return prev;
        return [...prev, res.data];
      });
      stopTyping();
    } catch (err) {
      console.error('Error sending message:', err);
    }
  }, [conversation]);

  // Typing indicators
  const sendTyping = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || !conversation) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit('chat:typing_start', { conversationId: conversation._id });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
    }, 2000);
  }, [conversation]);

  const stopTyping = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || !conversation) return;

    if (isTypingRef.current) {
      isTypingRef.current = false;
      socket.emit('chat:typing_stop', { conversationId: conversation._id });
    }
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  }, [conversation]);

  // Handle bot button click
  const handleBotButtonClick = useCallback(async (buttonId: string, messageId: string) => {
    if (!conversation) return;

    // Optimistically mark the button as selected locally
    setMessages(prev => prev.map(m => {
      if (m._id === messageId && m.metadata?.buttons) {
        return { ...m, metadata: { ...m.metadata, selectedButtonId: buttonId } };
      }
      return m;
    }));

    try {
      await chatApi.sendBotResponse(conversation._id, buttonId);
    } catch (err) {
      // Revert on error
      setMessages(prev => prev.map(m => {
        if (m._id === messageId && m.metadata?.selectedButtonId === buttonId) {
          return { ...m, metadata: { ...m.metadata, selectedButtonId: null } };
        }
        return m;
      }));
      console.error('Error sending bot response:', err);
    }
  }, [conversation]);

  // Rate a resolved conversation
  const rateConversation = useCallback(async (rating: number) => {
    if (!conversation) return;

    try {
      await chatApi.rateConversation(conversation._id, rating);
      setConversation(prev => prev ? { ...prev, satisfactionRating: rating } : prev);
    } catch (err) {
      console.error('Error rating conversation:', err);
    }
  }, [conversation]);

  // Mark read on new incoming messages
  useEffect(() => {
    if (!conversation || messages.length === 0) return;

    const lastMsg = messages[messages.length - 1];
    if (lastMsg.senderModel !== 'client') {
      chatApi.markRead(conversation._id, lastMsg._id).catch(() => { /* noop */ });
    }
  }, [messages.length, conversation]);

  return {
    conversation,
    messages,
    hasMore,
    loading,
    loadingMessages,
    typingUsers,
    agentOnline,
    startConversation,
    loadMoreMessages,
    handleSendMessage,
    handleBotButtonClick,
    rateConversation,
    sendTyping,
    stopTyping
  };
}
