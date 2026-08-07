import React, { useEffect, useMemo, useRef, useState, KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../core/context/AuthContext";
import useClientChat from "./hooks/useClientChat";
import useAgencyThread from "./hooks/useAgencyThread";
import { useChatInbox } from "./contexts/ChatInboxContext";
import type { Conversation, Message } from "./services/chatApi";
import {
  AGENCY_SECTION,
  agencyInitials,
  agencyName,
  agencySubtitle,
  buildInboxSections,
  canClientWrite,
  isAgencyThreadClosed,
  messageAlignment,
} from "./services/agencyChat";
import "./usermessages.css";

// The client's messages page — the UI designer's `cd-` chat shell wired to the real
// inbox. Two sections (D3): "Assistance" (the Cardnd support thread, pinned) and
// "Mes agences" (one thread per confirmed booking).
//
// Layout: this page is deliberately NOT under `UserLayout` — it renders as
// Header2 (the header WITHOUT the search nav) + this shell + Footer, so it carries
// no breadcrumb and no dashboard side menu. The route lives in `router.tsx`, not in
// `usermodule`; see the comment there.
//
// The support side keeps its own hook (`useClientChat`) with its bot flow, typing
// indicator and agent presence. Selecting an agency row swaps the right-hand pane to
// `useAgencyThread`. The two are never merged: the FAQ bot must not run on the
// agency channel and the support queue must not regress.
//
// The thread LIST comes from ChatInboxContext, not a local fetch — the provider
// holds one socket joined to every thread's room, so a reply on a thread that is not
// currently open still moves this sidebar and its unread badges.

/* ------------------------------- Icons --------------------------------- */

const S = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const IconSearch = () => (
  <svg width={17} height={17} viewBox="0 0 24 24" strokeWidth={1.7} {...S}>
    <circle cx={11} cy={11} r={7} />
    <path d="m21 21-4.3-4.3" />
  </svg>
);
const IconHeadset = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={1.6} {...S}>
    <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
    <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
  </svg>
);
const IconBack = () => (
  <svg width={22} height={22} viewBox="0 0 24 24" strokeWidth={1.8} {...S}>
    <path d="m15 18-6-6 6-6" />
  </svg>
);
const IconSend = () => (
  <svg width={21} height={21} viewBox="0 0 24 24" strokeWidth={1.8} {...S}>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);
const IconCheck = () => (
  <svg width={15} height={15} viewBox="0 0 24 24" strokeWidth={2} {...S}>
    <path d="m2 12 4 4L14 6" />
    <path d="m11 15 1.5 1.5L22 6" />
  </svg>
);

/* ------------------------------ Formatting ------------------------------ */

const formatTime = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })
    : "";

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/**
 * The mock had a single hardcoded "Aujourd'hui" chip. A real transcript spans days,
 * and stamping today's label over last week's messages is worse than no separator,
 * so the label is derived per message and only rendered when the day changes.
 */
const dayLabel = (iso?: string): string => {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(d, today)) return "Aujourd'hui";
  if (sameDay(d, yesterday)) return "Hier";
  return d.toLocaleDateString("fr-MA", { day: "2-digit", month: "2-digit", year: "numeric" });
};

/* ------------------------------- Avatar --------------------------------- */

/**
 * Support wears the headset mark; an agency wears its initials (D2 — the
 * counterparty is a rental agency, never Cardnd).
 *
 * The presence dot is support-only, unlike the mock, which showed one on every row.
 * `agentOnline` is CARDND SUPPORT's presence; there is no agency presence signal at
 * all, so a dot on an agency row would be claiming the agency is online because a
 * Cardnd agent happens to be.
 */
function Avatar({
  kind,
  initials,
  size = 46,
  online,
}: {
  kind: "support" | "agency";
  initials?: string;
  size?: number;
  online?: boolean;
}) {
  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      {kind === "support" ? (
        <span
          className="cd-avatar"
          style={{ width: size, height: size, background: "#eaf1ff", color: "#3f6fb0" }}
        >
          <IconHeadset size={Math.round(size * 0.52)} />
        </span>
      ) : (
        <span
          className="cd-avatar"
          style={{
            width: size,
            height: size,
            background: "#114b31",
            color: "#fff",
            fontSize: size * 0.39,
            fontWeight: 700,
          }}
        >
          {initials}
        </span>
      )}
      {kind === "support" && (
        <span className="cd-dot" style={{ background: online ? "#22c55e" : "#c3cac6" }} />
      )}
    </div>
  );
}

/* ------------------------------ Component ------------------------------- */

const UserMessages: React.FC = () => {
  const { isAuthenticated, client } = useAuth();
  const navigate = useNavigate();
  const { conversations: inbox, socket, unreadFor, clearUnread } = useChatInbox();

  // `null` = the support thread is selected; otherwise an agency conversation id.
  const [selectedAgencyId, setSelectedAgencyId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "thread">("list");
  const [draft, setDraft] = useState("");
  const [query, setQuery] = useState("");

  const msgsRef = useRef<HTMLDivElement>(null);

  // No guard existed at all: logging out (or opening this URL unauthenticated)
  // used to leave the chat shell mounted with an empty inbox instead of moving
  // the client off the page. Same redirect-home pattern as reservationsHistory
  // / userreview / profile.
  useEffect(() => {
    if (!isAuthenticated || !client) {
      navigate("/", { replace: true });
    }
  }, [isAuthenticated, client, navigate]);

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
    sendTyping,
  } = useClientChat(isAuthenticated);

  const agencyThread = useAgencyThread(socket, selectedAgencyId);

  const isAgencyView = !!selectedAgencyId;
  const activeConversation = isAgencyView ? agencyThread.conversation : conversation;
  const activeMessages = isAgencyView ? agencyThread.messages : messages;
  const activeHasMore = isAgencyView ? agencyThread.hasMore : hasMore;
  const activeLoading = isAgencyView ? agencyThread.loading : loading;
  const activeLoadingMessages = isAgencyView ? agencyThread.loadingMessages : loadingMessages;
  const activeLoadMore = isAgencyView ? agencyThread.loadMoreMessages : loadMoreMessages;

  /* ------------------------------ Sidebar ------------------------------ */

  const agencyThreads = useMemo(
    () => buildInboxSections(inbox).find(s => s.key === AGENCY_SECTION)?.data || [],
    [inbox]
  );

  const matches = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase());
  const showSupportRow = !query.trim() || matches("Support Cardnd");
  const visibleAgencyThreads = agencyThreads.filter(
    c => !query.trim() || matches(agencyName(c)) || matches(agencySubtitle(c))
  );

  const supportUnread = conversation?._id ? unreadFor(conversation._id) : 0;

  const selectSupport = () => {
    setSelectedAgencyId(null);
    setMobileView("thread");
    startConversation();
    // The support hook fires POST /read itself; drop the badge in the same tick.
    if (conversation?._id) clearUnread(conversation._id);
  };

  const selectAgency = (id: string) => {
    setSelectedAgencyId(id);
    setMobileView("thread");
    clearUnread(id);
  };

  /* ------------------------------ Scrolling ---------------------------- */

  // Keyed on the LAST message id rather than the array length: "load older messages"
  // grows the array by prepending, and scrolling to the bottom there would throw the
  // client straight back out of the history they just asked for.
  const lastMessageId = activeMessages[activeMessages.length - 1]?._id;
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const el = msgsRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedAgencyId, lastMessageId]);

  /* ------------------------------ Composer ----------------------------- */

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    try {
      if (isAgencyView) {
        // No refresh needed — the provider is in this thread's room and patches
        // `lastMessage` from the echoed `chat:new_message`.
        await agencyThread.handleSendMessage(text);
      } else {
        await handleSendMessage(text);
      }
    } catch (err) {
      console.error("Error sending message:", err);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const onDraftChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(e.target.value);
    if (!isAgencyView) sendTyping();
  };

  // Support: the existing resolved/archived rule. Agency: D5 closure, with the
  // server's `canWrite` winning so the composer never disagrees with the send guard.
  const canType = isAgencyView
    ? canClientWrite(activeConversation)
    : !!conversation && conversation.status !== "resolved" && conversation.status !== "archived";

  /* ------------------------------- Header ------------------------------ */

  const headerName = isAgencyView ? agencyName(activeConversation) : "Support Cardnd";
  const headerSubtitle = isAgencyView
    ? isAgencyThreadClosed(activeConversation)
      ? "Conversation fermée"
      : agencySubtitle(activeConversation) || "Réservation confirmée"
    : conversation?.status === "waiting_for_agent"
      ? "En attente d'un agent…"
      : conversation?.assignedAgent
        ? "Agent connecté"
        : "Support Cardnd";

  const convTyping = conversation?._id ? typingUsers[conversation._id] : {};
  const isAgentTyping = !isAgencyView && Object.keys(convTyping || {}).length > 0;

  const previewOf = (conv: Conversation | null | undefined) =>
    conv?.lastMessage?.content?.trim() || "";

  /* -------------------------------- Render ----------------------------- */

  let lastRenderedDay = "";

  // Placed after every hook above (Rules of Hooks) — evites le clignotement
  // pendant la redirection déclenchée par l'effet ci-dessus.
  if (!isAuthenticated || !client) return null;

  return (
    <div className="cd-page">
      <div className={`cd-shell ${mobileView === "thread" ? "view-thread" : "view-list"}`}>
        {/* ------------------------------ List ------------------------------ */}
        <aside className="cd-list">
          <div className="cd-list-head">
            <div className="cd-list-title-row">
              <h1 className="cd-title">Messages</h1>
            </div>
            <div className="cd-search">
              <span className="cd-search-ico">
                <IconSearch />
              </span>
              <input
                placeholder="Rechercher une conversation"
                value={query}
                onChange={e => setQuery(e.target.value)}
                aria-label="Rechercher une conversation"
              />
            </div>
          </div>

          <div className="cd-conv-scroll">
            {/* ── Assistance — always present, pinned on top (D3) ── */}
            {showSupportRow && (
              <div>
                <div className="cd-section">Assistance</div>
                <button
                  type="button"
                  className="cd-conv-row"
                  data-active={!isAgencyView}
                  onClick={selectSupport}
                >
                  <Avatar kind="support" online={agentOnline} />
                  <div className="cd-conv-main">
                    <div className="cd-conv-top">
                      <span className="cd-conv-name">Support Cardnd</span>
                      <span className="cd-conv-time">
                        {formatTime(conversation?.lastMessage?.sentAt)}
                      </span>
                    </div>
                    <div className="cd-conv-bottom">
                      <span className="cd-conv-preview" data-unread={supportUnread > 0}>
                        {conversation
                          ? previewOf(conversation) || "Conversation active"
                          : "Démarrer une conversation"}
                      </span>
                      {supportUnread > 0 && (
                        <span className="cd-badge">
                          {supportUnread > 99 ? "99+" : supportUnread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              </div>
            )}

            {/* ── Mes agences — one thread per confirmed booking ── */}
            {visibleAgencyThreads.length > 0 && (
              <div>
                <div className="cd-section">Mes agences</div>
                {visibleAgencyThreads.map(conv => {
                  const unread = unreadFor(conv._id);
                  const closed = isAgencyThreadClosed(conv);
                  return (
                    <button
                      type="button"
                      key={conv._id}
                      className="cd-conv-row"
                      data-active={selectedAgencyId === conv._id}
                      onClick={() => selectAgency(conv._id)}
                    >
                      <Avatar kind="agency" initials={agencyInitials(conv)} />
                      <div className="cd-conv-main">
                        <div className="cd-conv-top">
                          <span className="cd-conv-name">{agencyName(conv)}</span>
                          <span className="cd-conv-time">
                            {formatTime(conv.lastMessage?.sentAt)}
                          </span>
                        </div>
                        <div className="cd-conv-bottom">
                          <span className="cd-conv-preview" data-unread={unread > 0}>
                            {closed ? "Conversation fermée" : previewOf(conv) || agencySubtitle(conv)}
                          </span>
                          {unread > 0 && (
                            <span className="cd-badge">{unread > 99 ? "99+" : unread}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {!showSupportRow && visibleAgencyThreads.length === 0 && (
              <div className="cd-conv-empty">Aucune conversation ne correspond à votre recherche.</div>
            )}
          </div>
        </aside>

        {/* ----------------------------- Thread ----------------------------- */}
        <section className="cd-thread">
          <div className="cd-thread-head">
            <button
              type="button"
              className="cd-ibtn cd-mobile-only"
              onClick={() => setMobileView("list")}
              aria-label="Retour"
            >
              <IconBack />
            </button>
            <Avatar
              kind={isAgencyView ? "agency" : "support"}
              initials={agencyInitials(activeConversation)}
              size={44}
              online={agentOnline}
            />
            <div className="cd-thread-id">
              <div className="cd-thread-name">{headerName}</div>
              <div className="cd-thread-sub">{headerSubtitle}</div>
            </div>
          </div>

          <div className="cd-msgs" ref={msgsRef}>
            {activeLoading && <div className="cd-center-note">Chargement…</div>}

            {!activeLoading && !activeConversation && (
              <div className="cd-center-note">
                Sélectionnez « Support Cardnd » pour démarrer une conversation.
              </div>
            )}

            {activeHasMore && (
              <button
                type="button"
                className="cd-load-more"
                onClick={activeLoadMore}
                disabled={activeLoadingMessages}
              >
                {activeLoadingMessages ? "Chargement…" : "Charger les messages précédents"}
              </button>
            )}

            {activeConversation &&
              activeMessages.map((message: Message) => {
                // On the agency channel the counterparty is senderModel 'agency', so
                // alignment must not test for 'client' alone.
                const align = messageAlignment(message);
                const fromMe = align === "own";

                const day = dayLabel(message.createdAt);
                const showDay = day && day !== lastRenderedDay;
                if (showDay) lastRenderedDay = day;

                const buttons = !isAgencyView ? message.metadata?.buttons : undefined;
                const selectedButtonId = message.metadata?.selectedButtonId;

                return (
                  <React.Fragment key={message._id}>
                    {showDay && <div className="cd-day">{day}</div>}

                    {align === "system" ? (
                      <div className="cd-system">{message.content}</div>
                    ) : (
                      <div className="cd-row" data-me={fromMe}>
                        <div className="cd-bubble" data-me={fromMe}>
                          <div className="cd-text">{message.content}</div>

                          {/* Bot choices, support channel only. Without them the FAQ
                              bot asks a question this page offers no way to answer. */}
                          {buttons && buttons.length > 0 && (
                            <div className="cd-bot-actions">
                              {buttons.map(button => (
                                <button
                                  type="button"
                                  key={button.id}
                                  className="cd-bot-btn"
                                  data-selected={selectedButtonId === button.id}
                                  disabled={!!selectedButtonId}
                                  onClick={() => handleBotButtonClick(button.id, message._id)}
                                >
                                  {button.label}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="cd-meta" data-me={fromMe}>
                            <span>{formatTime(message.createdAt)}</span>
                            {fromMe && <IconCheck />}
                          </div>
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

            {isAgentTyping && (
              <div className="cd-row" data-me={false}>
                <div className="cd-bubble">
                  <div className="cd-text" style={{ color: "#8a938d", fontStyle: "italic" }}>
                    Un agent est en train d&apos;écrire…
                  </div>
                </div>
              </div>
            )}
          </div>

          {canType ? (
            <div className="cd-compose-bar">
              <textarea
                rows={1}
                value={draft}
                onChange={onDraftChange}
                onKeyDown={onKeyDown}
                placeholder="Tapez votre message..."
                aria-label="Votre message"
              />
              <button
                type="button"
                className="cd-send"
                onClick={send}
                disabled={!draft.trim()}
                aria-label="Envoyer"
              >
                <IconSend />
              </button>
            </div>
          ) : isAgencyView && activeConversation ? (
            <div className="cd-locked">
              Cette conversation est terminée. Vous pouvez la consulter, mais plus y répondre.
            </div>
          ) : conversation?.status === "resolved" ? (
            <div className="cd-locked">
              Cette conversation a été résolue. Démarrez une nouvelle conversation si nécessaire.
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
};

export default UserMessages;
