import React, { useEffect, useRef, KeyboardEvent } from "react";
import { useState } from "react";
import Breadcrumbs from "../common/breadcrumbs";
import Aos from "aos";
import ImageWithBasePath from "../../core/data/img/ImageWithBasePath";
import DashboardMenu from "./common/dashboard-menu";
import { Link } from "react-router-dom";
import { useAuth } from "../../core/context/AuthContext";
import useClientChat from "./hooks/useClientChat";

const UserMessages: React.FC = () => {
  const [openChat, setOpenChat] = useState<boolean>(false);
  const [newMessage, setNewMessage] = useState<string>("");
  const { isAuthenticated } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    Aos.init({ duration: 1200, once: true });
  }, []);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }, [messages.length]);

  const chatOpen = () => {
    setOpenChat(!openChat);
  };

  const onSendMessage = async () => {
    if (newMessage.trim() === "") return;
    await handleSendMessage(newMessage);
    setNewMessage("");
  };

  const handleKeyPress = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      onSendMessage();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    sendTyping();
  };

  // Get typing info for current conversation
  const convTyping = conversation?._id ? typingUsers[conversation._id] : {};
  const typingNames = Object.values(convTyping || {}).map(() => "Un agent");
  const isAgentTyping = typingNames.length > 0;

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString("fr-MA", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const statusLabel = conversation?.status === "waiting_for_agent"
    ? "En attente d'un agent..."
    : conversation?.assignedAgent
      ? "Agent connecté"
      : "Support Cardnd";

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
                      <Link
                        to="#"
                        className={`notify-block read-chat d-flex open-chat ${conversation ? "active" : ""}`}
                        onClick={startConversation}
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
                          <div>
                            <div className="last-chat-time block">
                              {conversation
                                ? (conversation.lastMessage?.content?.substring(0, 40) || "Conversation active")
                                : "Démarrer une conversation"}
                            </div>
                          </div>
                        </div>
                      </Link>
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
                      <div className="media-img-wrap flex-shrink-0">
                        <div className={`avatar ${agentOnline ? "avatar-online" : "avatar-away"}`}>
                          <ImageWithBasePath
                            src="assets/img/profiles/support-avatar.png"
                            alt="Support"
                            className="avatar-img rounded-circle"
                          />
                        </div>
                      </div>
                      <div className="media-body flex-grow-1">
                        <div className="user-name">Support Cardnd</div>
                        <div className="user-status">{statusLabel}</div>
                      </div>
                    </div>
                  </div>

                  <div className="chat-body">
                    <div className="chat-scroll">
                      {loading && (
                        <div className="text-center py-4 text-muted">Chargement...</div>
                      )}

                      {!loading && !conversation && (
                        <div className="text-center py-4 text-muted">
                          Cliquez sur &ldquo;Support Cardnd&rdquo; pour démarrer une conversation.
                        </div>
                      )}

                      {conversation && (
                        <ul className="list-unstyled">
                          {hasMore && (
                            <li className="text-center py-2">
                              <button
                                className="btn btn-sm btn-link"
                                onClick={loadMoreMessages}
                                disabled={loadingMessages}
                              >
                                {loadingMessages ? "Chargement..." : "Charger les messages précédents"}
                              </button>
                            </li>
                          )}

                          {messages.map((message) => {
                            const isSystem = message.senderModel === "system" || message.contentType === "system";
                            const isClient = message.senderModel === "client";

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
                                  <div className="avatar flex-shrink-0">
                                    <ImageWithBasePath
                                      src="assets/img/profiles/support-avatar.png"
                                      alt="Agent"
                                      className="avatar-img rounded-circle"
                                    />
                                  </div>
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
                  {conversation && conversation.status !== "resolved" && conversation.status !== "archived" ? (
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
