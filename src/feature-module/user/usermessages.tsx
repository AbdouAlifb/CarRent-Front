import React, { useEffect, useRef, KeyboardEvent } from "react";
import { useState } from "react";
import Breadcrumbs from "../common/breadcrumbs";
import Aos from "aos";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import DashboardMenu from "./common/dashboard-menu";
import { Link } from "react-router-dom";
import { useAuth } from "../../core/context/AuthContext";
import useClientChat from "./hooks/useClientChat";
import useAgencyThread from "./hooks/useAgencyThread";
import { useChatInbox } from "./contexts/ChatInboxContext";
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
import "./chat-agency.css";

// The client's messages page — two sections (D3): "Assistance" (the Cardnd support
// thread, pinned) and "Mes agences" (one thread per confirmed booking).
//
// The support side is untouched: it still runs on useClientChat, with the same bot
// flow and the same markup. Selecting an agency row switches the right-hand pane to
// useAgencyThread.
//
// The thread list comes from ChatInboxContext rather than a local fetch. It used to
// be loaded once on mount, and useAgencyThread's socket only listens while a thread
// is SELECTED — so a reply on any other thread never reached this sidebar and the
// list stayed stale until a reload. The provider holds one socket joined to every
// thread's room and keeps the list and the unread counters live for both this page
// and the floating bubble.

const UserMessages: React.FC = () => {
  const [openChat, setOpenChat] = useState<boolean>(false);
  const [newMessage, setNewMessage] = useState<string>("");
  const { isAuthenticated } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const {
    conversations: inbox,
    socket,
    unreadFor,
    clearUnread,
  } = useChatInbox();
  const [selectedAgencyId, setSelectedAgencyId] = useState<string | null>(null);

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
    sendTyping
  } = useClientChat(isAuthenticated);

  const agencyThread = useAgencyThread(socket, selectedAgencyId);

  // Which pane is showing: the support thread or one agency thread.
  const isAgencyView = !!selectedAgencyId;
  const activeConversation = isAgencyView ? agencyThread.conversation : conversation;
  const activeMessages = isAgencyView ? agencyThread.messages : messages;
  const activeHasMore = isAgencyView ? agencyThread.hasMore : hasMore;
  const activeLoading = isAgencyView ? agencyThread.loading : loading;
  const activeLoadingMessages = isAgencyView ? agencyThread.loadingMessages : loadingMessages;
  const activeLoadMore = isAgencyView ? agencyThread.loadMoreMessages : loadMoreMessages;

  const sections = buildInboxSections(inbox);
  const supportUnread = conversation?._id ? unreadFor(conversation._id) : 0;

  const selectSupport = () => {
    setSelectedAgencyId(null);
    startConversation();
    // The support thread's own hook fires POST /read; drop its badge in the same tick.
    if (conversation?._id) clearUnread(conversation._id);
  };

  const selectAgency = (id: string) => {
    setSelectedAgencyId(id);
    clearUnread(id);
  };

  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }, [activeMessages.length]);

  const chatOpen = () => {
    setOpenChat(!openChat);
  };

  const onSendMessage = async () => {
    if (newMessage.trim() === "") return;
    const text = newMessage;
    setNewMessage("");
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

  const handleKeyPress = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      onSendMessage();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    if (!isAgencyView) sendTyping();
  };

  // Get typing info for current conversation (support thread only)
  const convTyping = conversation?._id ? typingUsers[conversation._id] : {};
  const typingNames = Object.values(convTyping || {}).map(() => "Un agent");
  const isAgentTyping = !isAgencyView && typingNames.length > 0;

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString("fr-MA", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const statusLabel = isAgencyView
    ? (isAgencyThreadClosed(activeConversation)
        ? "Conversation fermée"
        : agencySubtitle(activeConversation) || "Réservation confirmée")
    : conversation?.status === "waiting_for_agent"
      ? "En attente d'un agent..."
      : conversation?.assignedAgent
        ? "Agent connecté"
        : "Support Cardnd";

  const headerName = isAgencyView ? agencyName(activeConversation) : "Support Cardnd";

  // Support: the existing resolved/archived rule. Agency: D5 closure, with the
  // server's canWrite winning so the composer never disagrees with the send guard.
  const canType = isAgencyView
    ? canClientWrite(activeConversation)
    : !!conversation && conversation.status !== "resolved" && conversation.status !== "archived";

  return (
    <>
      <Breadcrumbs title="Messages" subtitle="Messages" />
      <DashboardMenu />
      <div className="content content-chat top-space-chat">
        <div className="container">
          <div className="content-header">
            <h4>Messages</h4>
          </div>
          <div className={`row chat-window ${openChat ? "chat-slide" : ""}`}>
            <div className="col-xl-12">
              <div className={`chat-window ${openChat ? "chat-slide" : ""}`}>
                {/* Left sidebar — single "Support" entry */}
                <div className="chat-cont-left">
                  <div className="chat-header">
                    <span>Chats</span>
                  </div>
                  <div className="chat-users-list">
                    <div className="chat-scroll">
                      {/* ── Assistance — always present, pinned on top (D3) ── */}
                      <div className="fw-bold text-uppercase small text-muted px-3 pt-3 pb-1">
                        Assistance
                      </div>
                      <Link
                        to="#"
                        className={`notify-block read-chat d-flex open-chat ${!isAgencyView && conversation ? "active" : ""} ${supportUnread > 0 ? "chat-row-unread" : ""}`}
                        onClick={selectSupport}
                      >
                        <div className="media-img-wrap flex-shrink-0">
                          <div className={`avatar ${agentOnline ? "avatar-online" : "avatar-away"}`}>
                            <ImageWithBasePath
                              src="assets/img/profiles/support-avatar.png"
                              alt="Support"
                              className="avatar-img rounded-circle"
                            />
                          </div>
                        </div>
                        <div className="media-body chat-custom flex-grow-1">
                          <div>
                            <div className="user-name">Support Cardnd</div>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            <div className="last-chat-time block">
                              {conversation
                                ? (conversation.lastMessage?.content?.substring(0, 40) || "Conversation active")
                                : "Démarrer une conversation"}
                            </div>
                            {supportUnread > 0 && (
                              <span className="chat-unread-badge">
                                {supportUnread > 99 ? "99+" : supportUnread}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>

                      {/* ── Mes agences — one thread per confirmed booking ── */}
                      {sections
                        .filter((section) => section.key === AGENCY_SECTION)
                        .map((section) => (
                          <React.Fragment key={section.key}>
                            <div className="fw-bold text-uppercase small text-muted px-3 pt-3 pb-1">
                              Mes agences
                            </div>
                            {section.data.map((conv) => {
                              const unread = unreadFor(conv._id);
                              return (
                                <Link
                                  key={conv._id}
                                  to="#"
                                  className={`notify-block read-chat d-flex open-chat ${selectedAgencyId === conv._id ? "active" : ""} ${unread > 0 ? "chat-row-unread" : ""}`}
                                  onClick={() => selectAgency(conv._id)}
                                >
                                  {/* Initials, not the Cardnd support portrait — the
                                      counterparty here is a rental agency (D2). */}
                                  <div className="media-img-wrap flex-shrink-0">
                                    <span className="agency-avatar" aria-hidden="true">
                                      {agencyInitials(conv)}
                                    </span>
                                  </div>
                                  <div className="media-body chat-custom flex-grow-1">
                                    <div>
                                      <div className="user-name">{agencyName(conv)}</div>
                                      <div className="small text-muted">{agencySubtitle(conv)}</div>
                                    </div>
                                    <div className="d-flex align-items-center gap-2">
                                      <div className="last-chat-time block">
                                        {isAgencyThreadClosed(conv)
                                          ? "Fermée"
                                          : (conv.lastMessage?.content?.substring(0, 40) || "Aucun message")}
                                      </div>
                                      {unread > 0 && (
                                        <span className="chat-unread-badge">
                                          {unread > 99 ? "99+" : unread}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </Link>
                              );
                            })}
                          </React.Fragment>
                        ))}
                    </div>
                  </div>
                </div>

                {/* Right — Chat area */}
                <div className="chat-cont-right">
                  <div className="chat-header">
                    <Link onClick={chatOpen} id="back_user_list" to="#" className="back-user-list">
                      <i className="feather icon-chevron-left" />
                    </Link>
                    <div className="notify-block d-flex">
                      {/* `agentOnline` is CARDND SUPPORT's presence. Showing it on an
                          agency thread claimed the agency was online because a Cardnd
                          agent happened to be — there is no agency presence signal. */}
                      <div className="media-img-wrap flex-shrink-0">
                        {isAgencyView ? (
                          <span className="agency-avatar" aria-hidden="true">
                            {agencyInitials(activeConversation)}
                          </span>
                        ) : (
                          <div className={`avatar ${agentOnline ? "avatar-online" : "avatar-away"}`}>
                            <ImageWithBasePath
                              src="assets/img/profiles/support-avatar.png"
                              alt="Support"
                              className="avatar-img rounded-circle"
                            />
                          </div>
                        )}
                      </div>
                      <div className="media-body flex-grow-1">
                        <div className="user-name">{headerName}</div>
                        <div className="user-status">{statusLabel}</div>
                      </div>
                    </div>
                  </div>

                  <div className="chat-body">
                    <div className="chat-scroll">
                      {activeLoading && (
                        <div className="text-center py-4 text-muted">Chargement...</div>
                      )}

                      {!activeLoading && !activeConversation && (
                        <div className="text-center py-4 text-muted">
                          Cliquez sur &ldquo;Support Cardnd&rdquo; pour démarrer une conversation.
                        </div>
                      )}

                      {activeConversation && (
                        <ul className="list-unstyled">
                          {activeHasMore && (
                            <li className="text-center py-2">
                              <button
                                className="btn btn-sm btn-link"
                                onClick={activeLoadMore}
                                disabled={activeLoadingMessages}
                              >
                                {activeLoadingMessages ? "Chargement..." : "Charger les messages précédents"}
                              </button>
                            </li>
                          )}

                          {activeMessages.map((message) => {
                            // On the agency channel the counterparty is senderModel
                            // 'agency', so alignment must not test for 'client' alone.
                            const align = messageAlignment(message);
                            const isSystem = align === "system";
                            const isClient = align === "own";

                            if (isSystem) {
                              return (
                                <li key={message._id} className="text-center my-2">
                                  <small className="text-muted fst-italic">{message.content}</small>
                                </li>
                              );
                            }

                            return (
                              <li
                                key={message._id}
                                className={`notify-block d-flex ${isClient ? "sent" : "received"}`}
                              >
                                {!isClient && (
                                  isAgencyView ? (
                                    <span className="agency-avatar agency-avatar-sm flex-shrink-0" aria-hidden="true">
                                      {agencyInitials(activeConversation)}
                                    </span>
                                  ) : (
                                    <div className="avatar flex-shrink-0">
                                      <ImageWithBasePath
                                        src="assets/img/profiles/support-avatar.png"
                                        alt="Agent"
                                        className="avatar-img rounded-circle"
                                      />
                                    </div>
                                  )
                                )}
                                <div className="media-body flex-grow-1">
                                  <div className="msg-box">
                                    <div>
                                      <p>{message.content}</p>
                                      <ul className="chat-msg-info">
                                        <li>
                                          <div className="chat-time">
                                            <span>{formatTime(message.createdAt)}</span>
                                          </div>
                                        </li>
                                      </ul>
                                    </div>
                                  </div>
                                </div>
                              </li>
                            );
                          })}

                          {isAgentTyping && (
                            <li className="notify-block d-flex received">
                              <div className="avatar flex-shrink-0">
                                <ImageWithBasePath
                                  src="assets/img/profiles/support-avatar.png"
                                  alt="Agent"
                                  className="avatar-img rounded-circle"
                                />
                              </div>
                              <div className="media-body flex-grow-1">
                                <div className="msg-box">
                                  <div>
                                    <p className="text-muted fst-italic">Un agent est en train d&apos;écrire...</p>
                                  </div>
                                </div>
                              </div>
                            </li>
                          )}
                        </ul>
                      )}

                      <div ref={messagesEndRef} />
                    </div>
                  </div>

                  {/* Input */}
                  {canType ? (
                    <div className="chat-footer">
                      <div className="input-group">
                        <input
                          type="text"
                          className="input-msg-send form-control rounded-pill"
                          placeholder="Tapez votre message..."
                          value={newMessage}
                          onChange={handleInputChange}
                          onKeyPress={handleKeyPress}
                        />
                        <button
                          type="button"
                          className="btn msg-send-btn rounded-pill ms-2"
                          onClick={onSendMessage}
                          disabled={!newMessage.trim()}
                        >
                          <i className="fa-solid fa-paper-plane" />
                        </button>
                      </div>
                    </div>
                  ) : isAgencyView && activeConversation ? (
                    <div className="chat-footer">
                      <div className="text-center text-muted py-3">
                        Cette conversation est terminée. Vous pouvez la consulter, mais plus y répondre.
                      </div>
                    </div>
                  ) : conversation?.status === "resolved" ? (
                    <div className="chat-footer">
                      <div className="text-center text-muted py-3">
                        Cette conversation a été résolue. Démarrez une nouvelle conversation si nécessaire.
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default UserMessages;
