// contexts/ChatInboxContext.tsx — the client's cross-channel inbox, storefront side.
//
// Why this exists
// ---------------
// Before it, the storefront had three separate problems that were really one:
//
//   1. `usermessages.tsx` fetched its list once on mount. `useAgencyThread`'s socket
//      only listens while a thread is SELECTED, so a reply on any other thread never
//      reached the sidebar — the list was stale until a page reload.
//   2. Nothing on the web ever read `unreadCounts`. It arrives in every payload and
//      was dropped on the floor, so a client had no signal that an agency answered.
//   3. `ChatBubble` decided whether to render by re-deriving "has an active
//      reservation" from `/api/stats/client/reservations`. That predicate excludes a
//      confirmed booking whose returnDate has passed — but the agency thread stays
//      open for 7 more days (D5). The bubble vanished during exactly the window
//      where deposit / damage / fuel disputes happen.
//
// All three are answered by one owner of "what threads does this client have, and
// how many messages have they not read". The provider holds it, the bubble and the
// messages page consume it.
//
// One socket, deliberately
// ------------------------
// This provider owns a single Socket.IO connection and hands it to `useAgencyThread`
// rather than letting each thread hook open its own. `useClientChat` is left alone —
// it drives the live support queue and the FAQ bot, and the rule on this initiative
// is that the support path must not regress (see specs/modules/chat/01-agency-channel.md).
// So a page costs at most two connections, never one per open thread.
//
// Nothing in here may throw. It is mounted app-wide, above the whole router; an
// exception in a socket handler or a failed fetch must degrade to "no badge", never
// to a blank site.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import io, { Socket } from 'socket.io-client';
import BASE_URL from '../../../config';
import { useAuth } from '../../../core/context/AuthContext';
import * as chatApi from '../services/chatApi';
import type { Conversation, Message } from '../services/chatApi';
import { isAgencyConversation, openAgencyThreads, totalUnread, unreadOf } from '../services/agencyChat';

interface ChatInboxValue {
  /** Every thread of this client, both channels. Empty until the first fetch lands. */
  conversations: Conversation[];
  /** The socket the agency thread hooks ride on. Null while logged out. */
  socket: Socket | null;
  /** Unread across both channels — the launcher badge. */
  unreadTotal: number;
  /** Unread on one thread, live: server counts patched by socket arrivals. */
  unreadFor: (conversationId: string) => number;
  /**
   * Zero one thread's badge. Called by whichever surface is DISPLAYING the thread —
   * the bubble or the messages page — alongside the `POST /read` its hook fires, so
   * the badge drops in the same tick instead of waiting for the next refresh.
   */
  clearUnread: (conversationId: string) => void;
  /** Agency threads that still accept a reply (D5). Drives the bubble's pill strip. */
  openAgencyConversations: Conversation[];
  /**
   * The most recent message that arrived for this client without being read, on
   * either channel — what the bubble's preview popup shows.
   *
   * It lives here rather than in the bubble because the bubble used to derive it by
   * diffing the SUPPORT message array, which meant an agency reply produced no
   * preview at all. On the web this popup is the closest thing to a notification
   * the client gets (there is no push and no e-mail yet — P5).
   */
  lastIncoming: { conversationId: string; content: string; at: string } | null;
  dismissLastIncoming: () => void;
  /** Re-fetch the list from the server. Safe to call at any time; never throws. */
  refresh: () => Promise<void>;
  /**
   * Deep link: open the floating bubble on a thread. `null` means the support
   * thread. Used by "Contacter l'agence" on a booking and by the success page.
   */
  openThread: (conversationId: string | null) => void;
  /** Bubble open state, owned here so any page can open it. */
  isBubbleOpen: boolean;
  setBubbleOpen: (open: boolean) => void;
  /** Which thread the bubble is showing; null = support. */
  activeThreadId: string | null;
  setActiveThreadId: (id: string | null) => void;
}

const noop = () => { /* provider absent — every consumer degrades to "no inbox" */ };

const ChatInboxContext = createContext<ChatInboxValue>({
  conversations: [],
  socket: null,
  unreadTotal: 0,
  unreadFor: () => 0,
  clearUnread: noop,
  openAgencyConversations: [],
  lastIncoming: null,
  dismissLastIncoming: noop,
  refresh: async () => { /* no provider mounted */ },
  openThread: noop,
  isBubbleOpen: false,
  setBubbleOpen: noop,
  activeThreadId: null,
  setActiveThreadId: noop,
});

export const useChatInbox = () => useContext(ChatInboxContext);

export const ChatInboxProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, client } = useAuth();
  const clientId =
    (client as any)?.clientId || (client as any)?._id || (client as any)?.id || null;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isBubbleOpen, setBubbleOpen] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);

  // Live deltas on top of the server's `unreadCounts`, keyed by conversation id.
  // The server count is the baseline at fetch time; this holds what has arrived
  // since, so the badge moves without a round trip.
  const [liveUnread, setLiveUnread] = useState<Record<string, number>>({});
  const [lastIncoming, setLastIncoming] =
    useState<{ conversationId: string; content: string; at: string } | null>(null);

  // Refs so socket handlers — which are registered once — always read current values
  // instead of closing over the first render's state.
  const activeThreadRef = useRef<string | null>(null);
  const bubbleOpenRef = useRef(false);
  const joinedRoomsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(true);

  useEffect(() => { activeThreadRef.current = activeThreadId; }, [activeThreadId]);
  useEffect(() => { bubbleOpenRef.current = isBubbleOpen; }, [isBubbleOpen]);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // ── The list ──────────────────────────────────────────────────────────────
  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setConversations([]);
      setLiveUnread({});
      return;
    }
    try {
      // 'all' — the only cross-channel call on the storefront besides the messages
      // page. Everything else stays channel-scoped (chat spec invariant 15).
      const res = await chatApi.fetchMyConversations('all');
      if (!mountedRef.current) return;
      const list = Array.isArray(res.data) ? res.data : [];
      setConversations(list);
      // The server's counts are authoritative again — drop the accumulated deltas.
      setLiveUnread({});
    } catch (err) {
      // A failed inbox fetch must not break the page it is mounted on.
      console.error('Error loading chat inbox:', err);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // ── The socket ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated) {
      setSocket(null);
      return undefined;
    }

    const token = localStorage.getItem('jwt_token');
    const s = io(BASE_URL, { auth: { token }, transports: ['websocket', 'polling'] });

    // Every handler is wrapped: a malformed payload from the server must never take
    // the whole site down, and this provider sits above the entire router.
    const safe = (fn: (payload?: any) => void) => (payload?: any) => {
      try {
        fn(payload);
      } catch (err) {
        console.error('Chat inbox socket handler error:', err);
      }
    };

    s.on('connect', safe(() => {
      // The server derives the identity from the JWT and ignores the argument; the
      // personal room is what carries `chat:new_conversation` when diffusion opens
      // an agency thread.
      s.emit('register');
      // A reconnect gets a new socket id and therefore lost every room membership.
      joinedRoomsRef.current.forEach(id => s.emit('chat:join', { conversationId: id }));
    }));

    // `chat:new_message` is only emitted to `conv:<id>`, so the client has to be in
    // every thread's room to hear about a thread it is not currently reading.
    s.on('chat:new_message', safe(({ message, conversationId }: { message: Message; conversationId: string }) => {
      if (!conversationId) return;

      setConversations(prev =>
        prev.map(c =>
          c._id === conversationId
            ? {
                ...c,
                lastMessage: {
                  content: message?.content || '',
                  senderModel: message?.senderModel || '',
                  sender: message?.sender,
                  sentAt: message?.createdAt || new Date().toISOString(),
                },
                updatedAt: message?.createdAt || new Date().toISOString(),
              }
            : c
        )
      );

      // The client's own message is not unread, and neither is one arriving in the
      // thread they are looking at right now.
      if (message?.senderModel === 'client') return;
      const isBeingRead = bubbleOpenRef.current && activeThreadRef.current === conversationId;
      if (isBeingRead) return;

      setLiveUnread(prev => ({ ...prev, [conversationId]: (prev[conversationId] || 0) + 1 }));

      // System messages ("Votre agence peut désormais répondre…") are context, not
      // someone talking — they should not pop a "new message" bubble.
      if (message?.senderModel !== 'system' && message?.contentType !== 'system') {
        setLastIncoming({
          conversationId,
          content: message?.content || '',
          at: message?.createdAt || new Date().toISOString(),
        });
      }
    }));

    // Opening (diffusion confirm) and closure (cancel / transfer / revert / dates)
    // both arrive here, on the client's personal room.
    s.on('chat:new_conversation', safe(() => { refresh(); }));

    s.on('chat:conversation_updated', safe(({ conversation }: { conversation: Conversation }) => {
      if (!conversation?._id) return;
      setConversations(prev => {
        const known = prev.some(c => c._id === conversation._id);
        if (!known) return prev;
        return prev.map(c => (c._id === conversation._id ? { ...c, ...conversation } : c));
      });
    }));

    setSocket(s);

    return () => {
      s.removeAllListeners();
      s.disconnect();
      joinedRoomsRef.current.clear();
      setSocket(null);
    };
  }, [isAuthenticated, refresh]);

  // ── Room membership follows the list ──────────────────────────────────────
  // Join every thread once it is known, leave nothing: a thread the client still
  // owns should keep delivering, and the socket is torn down on logout anyway.
  useEffect(() => {
    if (!socket) return;
    conversations.forEach(c => {
      if (!c?._id || joinedRoomsRef.current.has(c._id)) return;
      joinedRoomsRef.current.add(c._id);
      try {
        socket.emit('chat:join', { conversationId: c._id });
      } catch (err) {
        console.error('Chat inbox join error:', err);
      }
    });
  }, [socket, conversations]);

  // ── Reading a thread clears its counter ───────────────────────────────────
  const clearUnread = useCallback((conversationId: string) => {
    if (!conversationId) return;
    setLiveUnread(prev => (prev[conversationId] ? { ...prev, [conversationId]: 0 } : prev));
    setConversations(prev =>
      prev.map(c =>
        c._id === conversationId && (c.unreadCounts || []).some(u => (u.count || 0) > 0)
          ? { ...c, unreadCounts: (c.unreadCounts || []).map(u => ({ ...u, count: 0 })) }
          : c
      )
    );
  }, []);

  // The bubble is the one surface whose "displaying" state the provider already
  // owns, so it is cleared here rather than in the component.
  useEffect(() => {
    if (isBubbleOpen && activeThreadId) clearUnread(activeThreadId);
  }, [isBubbleOpen, activeThreadId, clearUnread]);

  const unreadFor = useCallback(
    (conversationId: string) => {
      const conv = conversations.find(c => c._id === conversationId);
      return unreadOf(conv, clientId) + (liveUnread[conversationId] || 0);
    },
    [conversations, clientId, liveUnread]
  );

  const unreadTotal = useMemo(() => {
    const live = Object.values(liveUnread).reduce((a, b) => a + b, 0);
    return totalUnread(conversations, clientId) + live;
  }, [conversations, clientId, liveUnread]);

  const openAgencyConversations = useMemo(
    () => openAgencyThreads(conversations),
    [conversations]
  );

  const dismissLastIncoming = useCallback(() => setLastIncoming(null), []);

  const openThread = useCallback((conversationId: string | null) => {
    setActiveThreadId(conversationId);
    setBubbleOpen(true);
    setLastIncoming(null);
  }, []);

  const value = useMemo<ChatInboxValue>(
    () => ({
      conversations,
      socket,
      unreadTotal,
      unreadFor,
      clearUnread,
      openAgencyConversations,
      lastIncoming,
      dismissLastIncoming,
      refresh,
      openThread,
      isBubbleOpen,
      setBubbleOpen,
      activeThreadId,
      setActiveThreadId,
    }),
    [
      conversations,
      socket,
      unreadTotal,
      unreadFor,
      clearUnread,
      openAgencyConversations,
      lastIncoming,
      dismissLastIncoming,
      refresh,
      openThread,
      isBubbleOpen,
      activeThreadId,
    ]
  );
  // `setBubbleOpen` / `setActiveThreadId` are React state setters and are stable by
  // contract, so they are intentionally absent from the dependency list.

  return <ChatInboxContext.Provider value={value}>{children}</ChatInboxContext.Provider>;
};

/** Re-exported so consumers do not each import the pure module for one predicate. */
export { isAgencyConversation };

export default ChatInboxContext;
