import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../../core/context/AuthContext";
import axiosInstance from "../../core/services/axiosInstance";
import useClientChat from "./hooks/useClientChat";
import useAgencyThread from "./hooks/useAgencyThread";
import { useChatInbox } from "./contexts/ChatInboxContext";
import {
  agencyInitials,
  agencyName,
  agencySubtitle,
  canClientWrite,
  pickDefaultThread,
} from "./services/agencyChat";
import BASE_URL from "../../config";

// The floating widget now carries BOTH channels.
//
// It used to be support-only, which meant the storefront had no place at all for a
// client to answer their agency: the only other surface, /user/user-messages, was
// never even registered as a route. Rather than a second widget, the window gains a
// pill strip — Support plus one pill per open agency thread — and swaps which
// thread the existing message pane renders. The strip is hidden entirely when the
// client has no agency thread, so for everyone else the bubble is unchanged.
//
// The support side still runs on useClientChat with its bot flow, rating and
// "nouvelle conversation" intact; none of that exists on the agency channel.

const ChatBubble: React.FC = () => {
  const { isAuthenticated, client } = useAuth();
  const {
    socket,
    conversations,
    unreadTotal,
    unreadFor,
    openAgencyConversations,
    lastIncoming,
    dismissLastIncoming,
    isBubbleOpen: isOpen,
    setBubbleOpen,
    activeThreadId,
    setActiveThreadId,
  } = useChatInbox();

  const [showTooltip, setShowTooltip] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [hasActiveReservation, setHasActiveReservation] = useState(false);
  const [checkDone, setCheckDone] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Visibility. The old gate was `hasActiveReservation` alone, re-derived from
  // /api/stats/client/reservations — a predicate that excludes a confirmed booking
  // whose returnDate has passed. But the agency thread stays open for 7 more days
  // (D5), so the bubble disappeared during exactly the window where deposit, damage
  // and fuel disputes are raised. An open agency thread is now sufficient on its own.
  //
  // It also gates the support hook: a client reachable only through an open agency
  // thread must still get a LIVE support thread if they click the Support pill.
  const isReachable =
    isAuthenticated && (hasActiveReservation || openAgencyConversations.length > 0);

  const {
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
  } = useClientChat(isReachable);

  // The agency side of the widget. `activeThreadId === null` means "support", and a
  // null id makes this hook idle — it holds no thread and opens no request.
  const agencyThread = useAgencyThread(socket, activeThreadId);
  const isAgencyView = !!activeThreadId;

  const [pendingRating, setPendingRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  // Reset rating state when conversation changes
  useEffect(() => {
    setPendingRating(0);
    setHoverRating(0);
    setRatingSubmitted(false);
  }, [conversation?._id]);

  // Check if user has an active reservation (confirmed or pending, within date range)
  useEffect(() => {
    if (!isAuthenticated || !client) {
      setHasActiveReservation(false);
      setCheckDone(true);
      return;
    }

    const checkReservations = async () => {
      try {
        const res = await axiosInstance.get("/api/stats/client/reservations");
        if (res.data.success && Array.isArray(res.data.data)) {
          const now = new Date();
          const active = res.data.data.some((r: any) => {
            if (!["pending", "confirmed"].includes(r.status)) return false;
            const start = new Date(r.startDate);
            const end = new Date(r.returnDate);
            // Reservation is "active" if the client is currently within the rental period
            // or has an upcoming confirmed/pending reservation
            return start <= now && end >= now || (start > now && r.status === "confirmed") || r.status === "pending";
          });
          setHasActiveReservation(active);
          if (active) {
            // Show tooltip after a short delay
            setTimeout(() => setShowTooltip(true), 1500);
          }
        }
      } catch (err) {
        // Silently fail — don't show bubble
        setHasActiveReservation(false);
      } finally {
        setCheckDone(true);
      }
    };

    checkReservations();
  }, [isAuthenticated, client]);

  // Hide tooltip after 8 seconds
  useEffect(() => {
    if (!showTooltip) return;
    const timer = setTimeout(() => setShowTooltip(false), 8000);
    return () => clearTimeout(timer);
  }, [showTooltip]);

  // Unread and the preview popup are both owned by ChatInboxContext now. The old
  // local version diffed the SUPPORT message array, so an agency reply produced
  // neither a badge nor a preview — the client had no signal at all.
  const unreadPreview = !isOpen && lastIncoming ? lastIncoming.content : null;

  // Auto-dismiss preview after 10 seconds
  useEffect(() => {
    if (!unreadPreview) return;
    const timer = setTimeout(() => dismissLastIncoming(), 10000);
    return () => clearTimeout(timer);
  }, [unreadPreview, dismissLastIncoming]);

  // Auto-scroll on new messages
  const activeMessages = isAgencyView ? agencyThread.messages : messages;
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    }
  }, [activeMessages.length, isOpen]);

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  const clientId =
    (client as any)?.clientId || (client as any)?._id || (client as any)?.id || null;

  const handleOpen = useCallback(async () => {
    // Land on whatever is actually waiting. Opening onto support while an agency
    // reply sits unread one pill away is how a client misses the message entirely.
    const target = pickDefaultThread(conversations, clientId);
    setActiveThreadId(target);
    setBubbleOpen(true);
    setShowTooltip(false);
    dismissLastIncoming();
    if (!target && !conversation) {
      await startConversation();
    }
  }, [
    conversations,
    clientId,
    conversation,
    startConversation,
    setActiveThreadId,
    setBubbleOpen,
    dismissLastIncoming,
  ]);

  // The preview popup names one specific thread — clicking it must open THAT one.
  const handleOpenPreview = useCallback(async () => {
    const target = lastIncoming?.conversationId || null;
    const isSupportThread = !target || target === conversation?._id;
    setActiveThreadId(isSupportThread ? null : target);
    setBubbleOpen(true);
    setShowTooltip(false);
    dismissLastIncoming();
    if (isSupportThread && !conversation) {
      await startConversation();
    }
  }, [
    lastIncoming,
    conversation,
    startConversation,
    setActiveThreadId,
    setBubbleOpen,
    dismissLastIncoming,
  ]);

  const handleClose = () => {
    setBubbleOpen(false);
  };

  const selectSupport = useCallback(async () => {
    setActiveThreadId(null);
    if (!conversation) await startConversation();
  }, [conversation, startConversation, setActiveThreadId]);

  const onSend = async () => {
    const text = newMessage.trim();
    if (!text) return;
    setNewMessage("");
    try {
      if (isAgencyView) {
        await agencyThread.handleSendMessage(text);
      } else {
        await handleSendMessage(text);
      }
    } catch (err) {
      // Put the text back so a failed send is recoverable rather than lost.
      setNewMessage(text);
      console.error("Error sending message:", err);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewMessage(e.target.value);
    // Typing indicators are a support-thread affordance; useAgencyThread does not
    // emit them, and firing the support hook's emitter while an agency thread is on
    // screen would advertise typing in the wrong conversation.
    if (!isAgencyView) sendTyping();
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString("fr-MA", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Typing indicator — support thread only.
  const convTyping = conversation?._id ? typingUsers[conversation._id] : {};
  const isAgentTyping = !isAgencyView && Object.keys(convTyping || {}).length > 0;

  const activeAgencyConv = isAgencyView
    ? (agencyThread.conversation ||
       conversations.find(c => c._id === activeThreadId) ||
       null)
    : null;

  const headerTitle = isAgencyView ? agencyName(activeAgencyConv) : "Support Cardnd";

  // On an agency thread there is no presence signal to show. `agentOnline` is CARDND
  // SUPPORT's presence — rendering it here claimed the agency was online because a
  // Cardnd agent happened to be. The booking handle is shown instead.
  const statusText = isAgencyView
    ? (agencySubtitle(activeAgencyConv) || "Réservation confirmée")
    : conversation?.status === "bot_flow"
      ? "Assistant automatique"
      : conversation?.status === "waiting_for_agent"
        ? "En attente d'un agent..."
        : agentOnline
          ? "Agent en ligne"
          : "Support Cardnd";

  const showPills = openAgencyConversations.length > 0;

  // The preview names whichever thread the message landed in, not always support.
  const previewConv = lastIncoming
    ? conversations.find(c => c._id === lastIncoming.conversationId)
    : undefined;
  const previewTitle =
    previewConv && previewConv.channel === "agency" ? agencyName(previewConv) : "Support Cardnd";

  const supportUnread = conversation?._id ? unreadFor(conversation._id) : 0;

  // The pane renders whichever thread is selected; the message markup below is
  // shared. Bot prompts and ratings simply never occur on the agency channel, and
  // `senderModel: 'agency'` already falls through to the "received" branch.
  const activeLoading = isAgencyView ? agencyThread.loading : loading;
  const activeHasMore = isAgencyView ? agencyThread.hasMore : hasMore;
  const activeLoadingMessages = isAgencyView ? agencyThread.loadingMessages : loadingMessages;
  const activeLoadMore = isAgencyView ? agencyThread.loadMoreMessages : loadMoreMessages;

  if (!checkDone || !isReachable) return null;

  return (
    <>
      {/* ── Styles ── */}
      <style>{`
        .cb-bubble {
          position: fixed;
          bottom: 28px;
          right: 28px;
          z-index: 9999;
          width: 60px;
          height: 60px;
          border-radius: 50%;
          background: #fff;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: transform .2s ease, box-shadow .2s ease;
          border: 2px solid #065a2b;
          outline: none;
          padding: 8px;
          overflow: visible;
          box-shadow: 0 2px 12px rgba(0,0,0,.1);
        }
        .cb-bubble:hover {
          transform: scale(1.06);
          box-shadow: 0 4px 18px rgba(6,90,43,.22);
        }
        .cb-bubble:active { transform: scale(.95); }
        .cb-bubble img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }

        /* Tooltip */
        .cb-tooltip {
          position: fixed;
          bottom: 100px;
          right: 28px;
          z-index: 9998;
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 12px 18px;
          box-shadow: 0 8px 30px rgba(0,0,0,.12);
          max-width: 220px;
          animation: cbSlideUp .4s ease;
        }
        .cb-tooltip::after {
          content: '';
          position: absolute;
          bottom: -8px;
          right: 24px;
          width: 16px;
          height: 16px;
          background: #fff;
          border-right: 1px solid #e5e7eb;
          border-bottom: 1px solid #e5e7eb;
          transform: rotate(45deg);
        }
        .cb-tooltip p {
          margin: 0;
          font-size: 13.5px;
          line-height: 1.45;
          color: #1f2937;
          font-weight: 500;
        }
        .cb-tooltip-close {
          position: absolute;
          top: 6px;
          right: 10px;
          background: none;
          border: none;
          font-size: 14px;
          color: #9ca3af;
          cursor: pointer;
          line-height: 1;
          padding: 2px;
        }

        @keyframes cbSlideUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        /* Chat Window */
        .cb-window {
          position: fixed;
          bottom: 100px;
          right: 28px;
          z-index: 10000;
          width: 380px;
          max-width: calc(100vw - 32px);
          height: 520px;
          max-height: calc(100vh - 140px);
          background: #fff;
          border-radius: 20px;
          box-shadow: 0 12px 48px rgba(0,0,0,.18), 0 4px 16px rgba(0,0,0,.08);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: cbWindowIn .25s ease;
        }
        @keyframes cbWindowIn {
          from { opacity: 0; transform: translateY(20px) scale(.95); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }

        /* Header */
        .cb-header {
          background: #fff;
          padding: 14px 20px;
          display: flex;
          align-items: center;
          gap: 12px;
          flex-shrink: 0;
          border-bottom: 2px solid #065a2b;
        }
        .cb-header-avatar {
          width: 38px;
          height: 38px;
          border-radius: 50%;
          border: 1.5px solid #e5e7eb;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          overflow: hidden;
          padding: 4px;
        }
        .cb-header-avatar img {
          width: 100%;
          height: 100%;
          object-fit: contain;
        }
        /* Agency identity in the header — initials, never the Cardnd logo. */
        .cb-agency-initials {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: #065a2b;
          color: #fff;
          font-size: 13px;
          font-weight: 700;
          letter-spacing: .3px;
        }

        /* Channel pills — rendered only when an open agency thread exists. */
        .cb-pills {
          display: flex;
          gap: 6px;
          padding: 8px 12px;
          overflow-x: auto;
          background: #f9fafb;
          border-bottom: 1px solid #e5e7eb;
          scrollbar-width: none;
        }
        .cb-pills::-webkit-scrollbar { display: none; }
        .cb-pill {
          position: relative;
          flex: 0 0 auto;
          max-width: 160px;
          padding: 6px 12px;
          border: 1px solid #e5e7eb;
          border-radius: 999px;
          background: #fff;
          color: #4b5563;
          font-size: 12.5px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          cursor: pointer;
          transition: background .15s ease, color .15s ease, border-color .15s ease;
        }
        .cb-pill:hover { border-color: #065a2b; color: #065a2b; }
        .cb-pill-active {
          background: #065a2b;
          border-color: #065a2b;
          color: #fff;
        }
        .cb-pill-active:hover { color: #fff; }
        .cb-pill-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          margin-left: 6px;
          border-radius: 50%;
          background: #ef4444;
          vertical-align: middle;
        }

        .cb-header-info { flex: 1; }
        .cb-header-title {
          color: #111827;
          font-size: 15px;
          font-weight: 700;
          margin: 0;
          line-height: 1.3;
        }
        .cb-header-status {
          color: #6b7280;
          font-size: 12px;
          margin: 0;
          line-height: 1.3;
        }
        .cb-header-status .cb-dot {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          margin-right: 5px;
          vertical-align: middle;
        }
        .cb-dot-green { background: #22c55e; }
        .cb-dot-yellow { background: #f59e0b; }
        .cb-close-btn {
          background: #f3f4f6;
          border: none;
          color: #6b7280;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 18px;
          transition: background .15s, color .15s;
          flex-shrink: 0;
        }
        .cb-close-btn:hover { background: #e5e7eb; color: #374151; }

        /* Messages area */
        .cb-messages {
          flex: 1;
          overflow-y: auto;
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          background: #f9fafb;
        }
        .cb-messages::-webkit-scrollbar { width: 5px; }
        .cb-messages::-webkit-scrollbar-track { background: transparent; }
        .cb-messages::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 10px; }

        .cb-msg {
          max-width: 80%;
          padding: 10px 14px;
          border-radius: 16px;
          font-size: 14px;
          line-height: 1.5;
          word-wrap: break-word;
          position: relative;
        }
        .cb-msg-client {
          align-self: flex-end;
          background: #065a2b;
          color: #fff;
          border-bottom-right-radius: 4px;
        }
        .cb-msg-agent {
          align-self: flex-start;
          background: #fff;
          color: #1f2937;
          border: 1px solid #e5e7eb;
          border-bottom-left-radius: 4px;
        }
        .cb-msg-system {
          align-self: center;
          background: transparent;
          color: #9ca3af;
          font-size: 12px;
          font-style: italic;
          text-align: center;
          padding: 4px 0;
        }
        .cb-msg-time {
          font-size: 10.5px;
          margin-top: 4px;
          opacity: .6;
        }
        .cb-msg-client .cb-msg-time { text-align: right; color: rgba(255,255,255,.7); }
        .cb-msg-agent .cb-msg-time { text-align: left; color: #9ca3af; }

        /* Typing indicator */
        .cb-typing {
          align-self: flex-start;
          display: flex;
          gap: 4px;
          padding: 10px 16px;
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          border-bottom-left-radius: 4px;
        }
        .cb-typing-dot {
          width: 7px;
          height: 7px;
          background: #9ca3af;
          border-radius: 50%;
          animation: cbBounce 1.4s infinite ease-in-out;
        }
        .cb-typing-dot:nth-child(2) { animation-delay: .2s; }
        .cb-typing-dot:nth-child(3) { animation-delay: .4s; }
        @keyframes cbBounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1); }
        }

        /* Load more */
        .cb-load-more {
          align-self: center;
          background: none;
          border: none;
          color: #065a2b;
          font-size: 12px;
          cursor: pointer;
          padding: 4px 8px;
          font-weight: 500;
        }
        .cb-load-more:hover { text-decoration: underline; }

        /* Input area */
        .cb-input-area {
          padding: 12px 16px;
          border-top: 1px solid #e5e7eb;
          display: flex;
          align-items: flex-end;
          gap: 10px;
          background: #fff;
          flex-shrink: 0;
        }
        .cb-textarea {
          flex: 1;
          resize: none;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          padding: 10px 14px;
          font-size: 14px;
          line-height: 1.4;
          outline: none;
          max-height: 80px;
          min-height: 40px;
          font-family: inherit;
          transition: border-color .15s;
          background: #f9fafb;
        }
        .cb-textarea:focus { border-color: #065a2b; background: #fff; }
        .cb-textarea::placeholder { color: #9ca3af; }
        .cb-send-btn {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          border: none;
          background: #065a2b;
          color: #fff;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background .15s, transform .1s;
          flex-shrink: 0;
        }
        .cb-send-btn:hover { background: #0a8a42; }
        .cb-send-btn:active { transform: scale(.92); }
        .cb-send-btn:disabled { background: #d1d5db; cursor: default; }
        .cb-send-btn svg { width: 18px; height: 18px; }

        /* Loading spinner */
        .cb-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          flex: 1;
          color: #9ca3af;
          font-size: 14px;
        }

        /* Resolved state */
        .cb-resolved {
          padding: 14px;
          text-align: center;
          color: #6b7280;
          font-size: 13px;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
        }

        /* Date separator */
        .cb-date-sep {
          align-self: center;
          font-size: 11px;
          color: #9ca3af;
          background: #f3f4f6;
          padding: 3px 12px;
          border-radius: 10px;
          margin: 4px 0;
        }

        /* Bot flow buttons */
        .cb-bot-buttons {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 4px 8px 8px;
          align-self: flex-start;
          max-width: 85%;
        }
        .cb-bot-btn {
          display: block;
          width: 100%;
          padding: 10px 16px;
          font-size: 13.5px;
          font-weight: 500;
          font-family: inherit;
          border: 1px solid #065a2b;
          border-radius: 12px;
          background: #fff;
          color: #065a2b;
          cursor: pointer;
          text-align: left;
          transition: background .15s, color .15s;
          line-height: 1.35;
        }
        .cb-bot-btn:hover:not(.cb-bot-btn-disabled) {
          background: #065a2b;
          color: #fff;
        }
        .cb-bot-btn-selected {
          background: #065a2b !important;
          color: #fff !important;
          font-weight: 600;
        }
        .cb-bot-btn-disabled {
          opacity: 0.5;
          cursor: default;
          pointer-events: none;
        }
        .cb-bot-btn-disabled.cb-bot-btn-selected {
          opacity: 1;
        }

        /* Bot flow hint */
        .cb-bot-flow-hint {
          padding: 14px;
          text-align: center;
          color: #9ca3af;
          font-size: 13px;
          border-top: 1px solid #e5e7eb;
          background: #f9fafb;
        }

        /* Reservation cards */
        .cb-reservation-cards {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 4px 8px 8px;
          align-self: flex-start;
          max-width: 90%;
        }
        .cb-reservation-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border: 1.5px solid #e5e7eb;
          border-radius: 12px;
          background: #fff;
          cursor: pointer;
          transition: border-color .15s, background .15s;
        }
        .cb-reservation-card:hover:not(.cb-rcard-disabled) {
          border-color: #065a2b;
          background: #f0fdf4;
        }
        .cb-reservation-card.cb-rcard-selected {
          border-color: #065a2b;
          background: #f0fdf4;
        }
        .cb-reservation-card.cb-rcard-disabled {
          opacity: 0.45;
          cursor: default;
          pointer-events: none;
        }
        .cb-reservation-card.cb-rcard-disabled.cb-rcard-selected {
          opacity: 1;
        }
        .cb-rcard-img {
          width: 64px;
          height: 48px;
          border-radius: 8px;
          object-fit: cover;
          background: #f3f4f6;
          flex-shrink: 0;
        }
        .cb-rcard-info {
          flex: 1;
          min-width: 0;
        }
        .cb-rcard-title {
          font-size: 13px;
          font-weight: 600;
          color: #1f2937;
          line-height: 1.3;
        }
        .cb-rcard-dates {
          font-size: 11.5px;
          color: #6b7280;
          margin-top: 2px;
        }
        .cb-rcard-bottom {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 3px;
        }
        .cb-rcard-status {
          font-size: 10px;
          font-weight: 600;
          padding: 1px 6px;
          border-radius: 6px;
        }
        .cb-rcard-price {
          font-size: 11.5px;
          font-weight: 600;
          color: #065a2b;
        }
        .cb-rcard-check {
          color: #065a2b;
          font-size: 16px;
          font-weight: 700;
          flex-shrink: 0;
        }

        /* Star rating */
        .cb-rating-row {
          display: flex;
          gap: 6px;
          padding: 4px 8px 8px;
          align-self: flex-start;
        }
        .cb-rating-star {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          border: 1.5px solid #e5e7eb;
          background: #fff;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all .15s;
        }
        .cb-rating-star:hover:not(.cb-rating-disabled) {
          border-color: #065a2b;
          background: #f0fdf4;
        }
        .cb-rating-star.cb-rating-filled {
          border-color: #065a2b;
          background: #d1fae5;
        }
        .cb-rating-star.cb-rating-disabled {
          cursor: default;
          pointer-events: none;
        }
        .cb-rating-star.cb-rating-disabled:not(.cb-rating-filled) {
          opacity: 0.4;
        }

        /* Unread badge */
        .cb-unread-badge {
          position: absolute;
          top: -4px;
          right: -4px;
          min-width: 20px;
          height: 20px;
          border-radius: 10px;
          background: #dc2626;
          color: #fff;
          font-size: 11px;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0 5px;
          line-height: 1;
          border: 2px solid #fff;
          pointer-events: none;
        }

        /* Message preview popup */
        .cb-preview {
          position: fixed;
          bottom: 100px;
          right: 28px;
          z-index: 9998;
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 12px 36px 12px 16px;
          box-shadow: 0 8px 30px rgba(0,0,0,.12);
          max-width: 260px;
          cursor: pointer;
          animation: cbSlideUp .3s ease;
          transition: opacity .2s;
        }
        .cb-preview::after {
          content: '';
          position: absolute;
          bottom: -8px;
          right: 24px;
          width: 16px;
          height: 16px;
          background: #fff;
          border-right: 1px solid #e5e7eb;
          border-bottom: 1px solid #e5e7eb;
          transform: rotate(45deg);
        }
        .cb-preview-header {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-bottom: 4px;
        }
        .cb-preview-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #065a2b;
          flex-shrink: 0;
        }
        .cb-preview-title {
          font-size: 11.5px;
          font-weight: 700;
          color: #065a2b;
          margin: 0;
        }
        .cb-preview-text {
          font-size: 13px;
          line-height: 1.4;
          color: #374151;
          margin: 0;
          word-wrap: break-word;
        }
        .cb-preview-close {
          position: absolute;
          top: 6px;
          right: 10px;
          background: none;
          border: none;
          font-size: 14px;
          color: #9ca3af;
          cursor: pointer;
          line-height: 1;
          padding: 2px;
        }

        /* Mobile — bottom sheet style */
        @media (max-width: 480px) {
          .cb-bubble {
            bottom: 16px;
            right: 16px;
            width: 52px;
            height: 52px;
            padding: 6px;
          }
          .cb-tooltip { right: 16px; bottom: 80px; max-width: calc(100vw - 32px); }
          .cb-preview { right: 16px; bottom: 80px; max-width: calc(100vw - 32px); }

          .cb-window {
            position: fixed;
            left: 0;
            right: 0;
            bottom: 0;
            top: auto;
            width: 100%;
            max-width: 100%;
            height: 88vh;
            max-height: 88vh;
            border-radius: 18px 18px 0 0;
            box-shadow: 0 -4px 32px rgba(0,0,0,.18);
            animation: cbSheetUp .25s ease;
          }

          .cb-header {
            padding: 14px 16px;
            gap: 10px;
            border-radius: 18px 18px 0 0;
          }
          .cb-header-avatar { width: 36px; height: 36px; }
          .cb-header-avatar img { width: 24px; height: 24px; }
          .cb-header-title { font-size: 15px; }
          .cb-header-status { font-size: 11.5px; }
          .cb-close-btn { width: 34px; height: 34px; font-size: 20px; }

          .cb-messages {
            padding: 12px 14px;
            gap: 6px;
          }
          .cb-msg {
            max-width: 85%;
            font-size: 14.5px;
            border-radius: 18px;
          }
          .cb-msg-client { border-bottom-right-radius: 4px; }
          .cb-msg-agent { border-bottom-left-radius: 4px; }

          .cb-bot-buttons { max-width: 92%; }
          .cb-bot-btn {
            padding: 12px 16px;
            font-size: 14px;
            border-radius: 14px;
          }

          .cb-reservation-cards { max-width: 95%; }

          .cb-input-area {
            padding: 10px 12px;
            padding-bottom: max(10px, env(safe-area-inset-bottom, 10px));
            gap: 10px;
          }
          .cb-textarea {
            font-size: 16px;
            min-height: 44px;
            border-radius: 22px;
          }
          .cb-send-btn { width: 44px; height: 44px; }
          .cb-send-btn svg { width: 20px; height: 20px; }

          .cb-bot-flow-hint {
            padding-bottom: max(14px, env(safe-area-inset-bottom, 14px));
          }
          .cb-resolved {
            padding-bottom: max(16px, env(safe-area-inset-bottom, 16px));
          }

          .cb-rating-row { gap: 8px; }
          .cb-rating-star { width: 40px; height: 40px; }
        }

        @keyframes cbSheetUp {
          from { opacity: 0; transform: translateY(40%); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* ── Message preview popup ── */}
      {unreadPreview && !isOpen && (
        <div className="cb-preview" onClick={handleOpenPreview}>
          <button className="cb-preview-close" onClick={(e) => { e.stopPropagation(); dismissLastIncoming(); }}>
            &times;
          </button>
          <div className="cb-preview-header">
            <span className="cb-preview-dot" />
            <p className="cb-preview-title">{previewTitle}</p>
          </div>
          <p className="cb-preview-text">
            {unreadPreview.length > 80 ? `${unreadPreview.substring(0, 80)}...` : unreadPreview}
          </p>
        </div>
      )}

      {/* ── Tooltip ── */}
      {showTooltip && !isOpen && !unreadPreview && (
        <div className="cb-tooltip">
          <button className="cb-tooltip-close" onClick={() => setShowTooltip(false)}>
            &times;
          </button>
          <p>Besoin d&apos;aide avec votre réservation ?</p>
        </div>
      )}

      {/* ── Bubble ── */}
      {!isOpen && (
        <button className="cb-bubble" onClick={handleOpen} aria-label="Ouvrir le chat">
          <img src="/assets/img/Cardnd-Logo-Black.png" alt="Cardnd" />
          {unreadTotal > 0 && (
            <span className="cb-unread-badge">{unreadTotal > 9 ? "9+" : unreadTotal}</span>
          )}
        </button>
      )}

      {/* ── Chat Window ── */}
      {isOpen && (
        <div className="cb-window">
          {/* Header */}
          <div className="cb-header">
            <div className="cb-header-avatar">
              {isAgencyView ? (
                <span className="cb-agency-initials">{agencyInitials(activeAgencyConv)}</span>
              ) : (
                <img src="/assets/img/Cardnd-Logo-Black.png" alt="Cardnd" />
              )}
            </div>
            <div className="cb-header-info">
              <p className="cb-header-title">{headerTitle}</p>
              <p className="cb-header-status">
                {/* No presence dot on an agency thread — see statusText above. */}
                {!isAgencyView && (
                  <span className={`cb-dot ${agentOnline ? "cb-dot-green" : "cb-dot-yellow"}`} />
                )}
                {statusText}
              </p>
            </div>
            <button className="cb-close-btn" onClick={handleClose} aria-label="Fermer">
              &times;
            </button>
          </div>

          {/* ── Channel pills ──
              Only rendered when the client actually has an open agency thread, so a
              client with none sees exactly the widget they saw before. */}
          {showPills && (
            <div className="cb-pills" role="tablist" aria-label="Conversations">
              <button
                role="tab"
                aria-selected={!isAgencyView}
                className={`cb-pill ${!isAgencyView ? "cb-pill-active" : ""}`}
                onClick={selectSupport}
              >
                Support
                {supportUnread > 0 && <span className="cb-pill-dot" />}
              </button>
              {openAgencyConversations.map((conv) => {
                const pillUnread = unreadFor(conv._id);
                return (
                  <button
                    key={conv._id}
                    role="tab"
                    aria-selected={activeThreadId === conv._id}
                    title={agencySubtitle(conv) || agencyName(conv)}
                    className={`cb-pill ${activeThreadId === conv._id ? "cb-pill-active" : ""}`}
                    onClick={() => setActiveThreadId(conv._id)}
                  >
                    {agencyName(conv)}
                    {pillUnread > 0 && <span className="cb-pill-dot" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Messages */}
          <div className="cb-messages">
            {activeLoading ? (
              <div className="cb-loading">
                {isAgencyView ? "Chargement de la conversation..." : "Connexion au support..."}
              </div>
            ) : (
              <>
                {activeHasMore && (
                  <button className="cb-load-more" onClick={activeLoadMore} disabled={activeLoadingMessages}>
                    {activeLoadingMessages ? "Chargement..." : "Messages précédents"}
                  </button>
                )}

                {activeMessages.map((msg, idx) => {
                  const isBotPrompt = msg.contentType === "bot_prompt";
                  const isSystem = msg.senderModel === "system" || msg.contentType === "system";
                  const isClient = msg.senderModel === "client";
                  const hasButtons = isBotPrompt && msg.metadata?.buttons && msg.metadata.buttons.length > 0;
                  const selectedBtnId = msg.metadata?.selectedButtonId;
                  const isReservationSelection = msg.metadata?.systemAction === "bot_reservation_selection";
                  const isRating = msg.metadata?.systemAction === "bot_rating";
                  const reservationCards = msg.metadata?.reservationCards;

                  // Date separator
                  const showDate =
                    idx === 0 ||
                    new Date(msg.createdAt).toDateString() !==
                      new Date(activeMessages[idx - 1].createdAt).toDateString();

                  const formatDateShort = (d: string) =>
                    new Date(d).toLocaleDateString("fr-MA", { day: "2-digit", month: "2-digit" });

                  const formatPrice = (n: number) =>
                    new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD" }).format(n);

                  const statusStyles: Record<string, { bg: string; color: string; label: string }> = {
                    pending: { bg: "#fef3c7", color: "#92400e", label: "En attente" },
                    confirmed: { bg: "#d1fae5", color: "#065f46", label: "Confirmée" },
                  };

                  return (
                    <React.Fragment key={msg._id}>
                      {showDate && (
                        <div className="cb-date-sep">
                          {new Date(msg.createdAt).toLocaleDateString("fr-MA", {
                            day: "2-digit",
                            month: "short",
                          })}
                        </div>
                      )}
                      {isBotPrompt && isReservationSelection && reservationCards?.length ? (
                        <>
                          <div className="cb-msg cb-msg-agent">
                            <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
                            <div className="cb-msg-time">{formatTime(msg.createdAt)}</div>
                          </div>
                          <div className="cb-reservation-cards">
                            {reservationCards.map((card) => {
                              const isSelected = selectedBtnId === card.reservationId;
                              const isDisabled = !!selectedBtnId;
                              const st = statusStyles[card.status] || statusStyles.pending;
                              return (
                                <div
                                  key={card.reservationId}
                                  className={`cb-reservation-card ${isSelected ? "cb-rcard-selected" : ""} ${isDisabled ? "cb-rcard-disabled" : ""}`}
                                  onClick={() => !isDisabled && handleBotButtonClick(card.reservationId, msg._id)}
                                >
                                  {card.carImage ? (
                                    <img className="cb-rcard-img" src={`${BASE_URL}/api${card.carImage}`} alt={card.carBrand} />
                                  ) : (
                                    <div className="cb-rcard-img" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "#9ca3af", fontSize: 11 }}>
                                      <svg width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="7.5" cy="17" r="1.5" /><circle cx="16.5" cy="17" r="1.5" /></svg>
                                    </div>
                                  )}
                                  <div className="cb-rcard-info">
                                    <div className="cb-rcard-title">{card.carBrand} {card.carSubBrand}</div>
                                    <div className="cb-rcard-dates">{formatDateShort(card.startDate)} au {formatDateShort(card.returnDate)}</div>
                                    <div className="cb-rcard-bottom">
                                      <span className="cb-rcard-status" style={{ background: st.bg, color: st.color }}>{st.label}</span>
                                      <span className="cb-rcard-price">{formatPrice(card.totalPrice)}</span>
                                    </div>
                                  </div>
                                  {isSelected && (
                                    <span className="cb-rcard-check">
                                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#065a2b" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                            {/* "Autre sujet" button */}
                            {msg.metadata!.buttons!.filter(b => b.id === "other").map((btn) => (
                              <button
                                key={btn.id}
                                className={`cb-bot-btn ${selectedBtnId === btn.id ? "cb-bot-btn-selected" : ""} ${selectedBtnId ? "cb-bot-btn-disabled" : ""}`}
                                disabled={!!selectedBtnId}
                                onClick={() => handleBotButtonClick(btn.id, msg._id)}
                              >
                                {btn.label}
                                {selectedBtnId === btn.id && (
                                  <svg style={{ marginLeft: 6, verticalAlign: "middle" }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                )}
                              </button>
                            ))}
                          </div>
                        </>
                      ) : isBotPrompt && isRating ? (
                        <>
                          <div className="cb-msg cb-msg-agent">
                            <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
                            <div className="cb-msg-time">{formatTime(msg.createdAt)}</div>
                          </div>
                          <div className="cb-rating-row">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const selectedVal = selectedBtnId ? parseInt(selectedBtnId) : 0;
                              const isFilled = selectedVal > 0 && star <= selectedVal;
                              const isDisabled = !!selectedBtnId;
                              return (
                                <button
                                  key={star}
                                  className={`cb-rating-star ${isFilled ? "cb-rating-filled" : ""} ${isDisabled ? "cb-rating-disabled" : ""}`}
                                  disabled={isDisabled}
                                  onClick={() => handleBotButtonClick(String(star), msg._id)}
                                >
                                  <svg width="18" height="18" viewBox="0 0 24 24" fill={isFilled ? "#065a2b" : "none"} stroke={isFilled ? "#065a2b" : "#9ca3af"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                  </svg>
                                </button>
                              );
                            })}
                          </div>
                        </>
                      ) : isBotPrompt ? (
                        <>
                          <div className="cb-msg cb-msg-agent">
                            <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
                            <div className="cb-msg-time">{formatTime(msg.createdAt)}</div>
                          </div>
                          {hasButtons && (
                            <div className="cb-bot-buttons">
                              {msg.metadata!.buttons!.map((btn) => (
                                <button
                                  key={btn.id}
                                  className={`cb-bot-btn ${selectedBtnId === btn.id ? "cb-bot-btn-selected" : ""} ${selectedBtnId ? "cb-bot-btn-disabled" : ""}`}
                                  disabled={!!selectedBtnId}
                                  onClick={() => handleBotButtonClick(btn.id, msg._id)}
                                >
                                  {btn.label}
                                  {selectedBtnId === btn.id && (
                                    <svg style={{ marginLeft: 6, verticalAlign: "middle" }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </>
                      ) : isSystem ? (
                        <div className="cb-msg cb-msg-system">{msg.content}</div>
                      ) : (
                        <div className={`cb-msg ${isClient ? "cb-msg-client" : "cb-msg-agent"}`}>
                          <div style={{ whiteSpace: "pre-wrap" }}>{msg.content}</div>
                          <div className="cb-msg-time">{formatTime(msg.createdAt)}</div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}

                {isAgentTyping && (
                  <div className="cb-typing">
                    <div className="cb-typing-dot" />
                    <div className="cb-typing-dot" />
                    <div className="cb-typing-dot" />
                  </div>
                )}

                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Input.
              The agency channel has none of support's states: no bot flow, no
              "resolved", no rating, no "nouvelle conversation". The only question is
              whether the thread is still open (D5), and the server's `canWrite` is
              authoritative so the composer can never disagree with the send guard. */}
          {isAgencyView ? (
            canClientWrite(agencyThread.conversation) ? (
              <div className="cb-input-area">
                <textarea
                  ref={inputRef}
                  className="cb-textarea"
                  placeholder="Tapez votre message..."
                  rows={1}
                  value={newMessage}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                />
                <button
                  className="cb-send-btn"
                  onClick={onSend}
                  disabled={!newMessage.trim()}
                  aria-label="Envoyer"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="cb-bot-flow-hint">
                Cette conversation est terminée. Vous pouvez la consulter, mais plus y répondre.
              </div>
            )
          ) : conversation && conversation.status === "bot_flow" ? (
            <div className="cb-bot-flow-hint">
              Utilisez les options ci-dessus
            </div>
          ) : conversation &&
          conversation.status !== "resolved" &&
          conversation.status !== "archived" ? (
            <div className="cb-input-area">
              <textarea
                ref={inputRef}
                className="cb-textarea"
                placeholder="Tapez votre message..."
                rows={1}
                value={newMessage}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
              />
              <button
                className="cb-send-btn"
                onClick={onSend}
                disabled={!newMessage.trim()}
                aria-label="Envoyer"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            </div>
          ) : conversation?.status === "resolved" ? (
            <div className="cb-resolved">
              {!conversation.satisfactionRating && !ratingSubmitted ? (
                <>
                  <div style={{ marginBottom: 8, color: "#374151", fontWeight: 600, fontSize: 13.5 }}>
                    Comment évaluez-vous cette assistance ?
                  </div>
                  <div className="cb-rating-row" style={{ justifyContent: "center", padding: "0 0 8px" }}>
                    {[1, 2, 3, 4, 5].map((star) => {
                      const isFilled = star <= (hoverRating || pendingRating);
                      return (
                        <button
                          key={star}
                          className={`cb-rating-star ${isFilled ? "cb-rating-filled" : ""}`}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={async () => {
                            setPendingRating(star);
                            setHoverRating(0);
                            await rateConversation(star);
                            setRatingSubmitted(true);
                          }}
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill={isFilled ? "#065a2b" : "none"} stroke={isFilled ? "#065a2b" : "#9ca3af"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    style={{
                      marginTop: 4,
                      background: "none",
                      color: "#9ca3af",
                      border: "none",
                      fontSize: 12,
                      cursor: "pointer",
                      textDecoration: "underline",
                    }}
                    onClick={startConversation}
                  >
                    Nouvelle conversation
                  </button>
                </>
              ) : (
                <>
                  {ratingSubmitted && (
                    <div style={{ color: "#065a2b", fontWeight: 600, fontSize: 13, marginBottom: 6 }}>
                      Merci pour votre évaluation !
                    </div>
                  )}
                  <div style={{ color: "#6b7280", fontSize: 13 }}>
                    Cette conversation a été résolue.
                  </div>
                  <button
                    style={{
                      marginTop: 8,
                      background: "#065a2b",
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "8px 16px",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                    onClick={startConversation}
                  >
                    Nouvelle conversation
                  </button>
                </>
              )}
            </div>
          ) : null}
        </div>
      )}
    </>
  );
};

export default ChatBubble;
