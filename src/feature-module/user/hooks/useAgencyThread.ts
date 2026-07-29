// hooks/useAgencyThread.ts — one client ⇄ agency thread, storefront side.
//
// Kept separate from useClientChat on purpose: that hook owns the support thread's
// bot flow, handoff and rating, and it also drives the floating ChatBubble on the
// public site. The FAQ bot never runs on the agency channel and these threads are
// never resolved or rated, so sharing it would have meant agency branches inside
// the live support path.
import { useState, useEffect, useCallback, useRef } from 'react';
import io, { Socket } from 'socket.io-client';
import BASE_URL from '../../../config';
import * as chatApi from '../services/chatApi';
import type { Conversation, Message } from '../services/chatApi';

export default function useAgencyThread(isAuthenticated: boolean, conversationId: string | null) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const conversationIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const token = localStorage.getItem('jwt_token');
    const socket = io(BASE_URL, { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      const clientData = localStorage.getItem('user');
      if (clientData) {
        try {
          socket.emit('register', JSON.parse(clientData).clientId);
        } catch (e) {
          // ignore parse error
        }
      }
      if (conversationIdRef.current) {
        socket.emit('chat:join', { conversationId: conversationIdRef.current });
      }
    });

    socket.on('chat:new_message', ({ message, conversationId: cid }: { message: Message; conversationId: string }) => {
      if (cid !== conversationIdRef.current) return;
      setMessages(prev => (prev.some(m => m._id === message._id) ? prev : [...prev, message]));
    });

    // Closure (cancel / transfer / revert / date change) must hide the composer live.
    socket.on('chat:conversation_updated', ({ conversation: updated }: { conversation: Conversation }) => {
      setConversation(prev => (prev && prev._id === updated._id ? { ...prev, ...updated } : prev));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!conversationId) {
      setConversation(null);
      setMessages([]);
      conversationIdRef.current = null;
      return;
    }

    let cancelled = false;
    const previous = conversationIdRef.current;
    if (previous && previous !== conversationId) {
      socketRef.current?.emit('chat:leave', { conversationId: previous });
    }
    conversationIdRef.current = conversationId;

    (async () => {
      setLoading(true);
      try {
        socketRef.current?.emit('chat:join', { conversationId });
        // The detail call carries `canWrite`; the list payload does not.
        const [convRes, msgRes] = await Promise.all([
          chatApi.fetchConversation(conversationId),
          chatApi.fetchMessages(conversationId, { limit: 50 }),
        ]);
        if (cancelled) return;
        setConversation(convRes.data);
        setMessages(msgRes.data.messages || []);
        setHasMore(msgRes.data.hasMore || false);

        const msgs = msgRes.data.messages || [];
        if (msgs.length > 0) {
          chatApi.markRead(conversationId, msgs[msgs.length - 1]._id).catch(() => {});
        }
      } catch (err) {
        console.error('Error loading agency thread:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [conversationId]);

  const loadMoreMessages = useCallback(async () => {
    if (!conversationId || !hasMore || loadingMessages) return;
    setLoadingMessages(true);
    try {
      const res = await chatApi.fetchMessages(conversationId, {
        before: messages[0]?._id,
        limit: 50,
      });
      setMessages(prev => [...(res.data.messages || []), ...prev]);
      setHasMore(res.data.hasMore || false);
    } catch (err) {
      console.error('Error loading older agency messages:', err);
    } finally {
      setLoadingMessages(false);
    }
  }, [conversationId, hasMore, loadingMessages, messages]);

  const handleSendMessage = useCallback(async (content: string) => {
    if (!conversationId || !content.trim()) return;
    const res = await chatApi.sendMessage(conversationId, content);
    setMessages(prev => (prev.some(m => m._id === res.data._id) ? prev : [...prev, res.data]));
  }, [conversationId]);

  return { conversation, messages, hasMore, loading, loadingMessages, loadMoreMessages, handleSendMessage };
}
