// hooks/useAgencyThread.ts — one client ⇄ agency thread, storefront side.
//
// Kept separate from useClientChat on purpose: that hook owns the support thread's
// bot flow, handoff and rating, and it also drives the floating ChatBubble on the
// public site. The FAQ bot never runs on the agency channel and these threads are
// never resolved or rated, so sharing it would have meant agency branches inside
// the live support path.
import { useState, useEffect, useCallback, useRef } from 'react';
import { Socket } from 'socket.io-client';
import * as chatApi from '../services/chatApi';
import type { Conversation, Message } from '../services/chatApi';

/**
 * One client ⇄ agency thread.
 *
 * The socket is INJECTED (from `ChatInboxContext`) rather than opened here. Two
 * reasons: the provider already holds a connection joined to every thread room for
 * the unread badge, and a hook that opened its own would double the connections on
 * the messages page and again on every remount. It also mirrors mobile, where
 * `useAgencyChat(socket, id)` takes the socket from `AuthContext`.
 *
 * A null socket is a supported state — the thread still loads and sends over REST,
 * it just will not update live. That is what happens for the brief window before the
 * provider's connection is up.
 */
export default function useAgencyThread(socket: Socket | null, conversationId: string | null) {
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const conversationIdRef = useRef<string | null>(null);
  // Held in a ref so the loader below can join a room without listing `socket` as a
  // dependency — re-running the loader every time the connection is (re)established
  // would refetch the whole thread on every reconnect.
  const socketRef = useRef<Socket | null>(socket);
  useEffect(() => { socketRef.current = socket; }, [socket]);

  useEffect(() => {
    if (!socket) return undefined;

    const onNewMessage = ({ message, conversationId: cid }: { message: Message; conversationId: string }) => {
      if (cid !== conversationIdRef.current) return;
      setMessages(prev => (prev.some(m => m._id === message._id) ? prev : [...prev, message]));
    };

    // Closure (cancel / transfer / revert / date change) must hide the composer live.
    const onConversationUpdated = ({ conversation: updated }: { conversation: Conversation }) => {
      if (!updated?._id) return;
      setConversation(prev => (prev && prev._id === updated._id ? { ...prev, ...updated } : prev));
    };

    socket.on('chat:new_message', onNewMessage);
    socket.on('chat:conversation_updated', onConversationUpdated);

    // Only this hook's own listeners are removed — the provider owns the socket and
    // keeps its own handlers (badge, list) attached across thread switches.
    return () => {
      socket.off('chat:new_message', onNewMessage);
      socket.off('chat:conversation_updated', onConversationUpdated);
    };
  }, [socket]);

  useEffect(() => {
    if (!conversationId) {
      setConversation(null);
      setMessages([]);
      conversationIdRef.current = null;
      return;
    }

    let cancelled = false;
    conversationIdRef.current = conversationId;

    (async () => {
      setLoading(true);
      try {
        // The provider joins every known thread's room, but a thread opened from a
        // deep link can be reached before that list has landed — joining again is
        // idempotent on the server (`socket.join` on a room already joined is a no-op).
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
          // A failed read receipt is cosmetic — never surface it.
          chatApi.markRead(conversationId, msgs[msgs.length - 1]._id).catch(() => undefined);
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
