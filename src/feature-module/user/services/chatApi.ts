// services/chatApi.ts — Client-side chat API calls
import axiosInstance from '../../../core/services/axiosInstance';

export type ChatChannel = 'support' | 'agency';

export interface Conversation {
  _id: string;
  channel?: ChatChannel;
  participants: {
    participantModel: string;
    participant: any;
    role: string;
  }[];
  status: string;
  assignedAgent: any;
  lastMessage: {
    content: string;
    senderModel: string;
    sender: string;
    sentAt: string;
  };
  createdAt: string;
  updatedAt: string;
  satisfactionRating?: number | null;
  botState?: { step: string | null; selectedTopicId: string | null };
  reservation?: any;
  agency?: any;
  // Agency channel only — the counterparty is the agency ENTITY (D2), and
  // `closesAt` is returnDate + 7d, after which the thread is read-only (D5).
  agencyParty?: { agency: any; closesAt?: string | null };
  // Returned by GET /:id on agency threads; authoritative for the composer state.
  canWrite?: boolean;
  unreadCounts?: { participantModel: string; participant: any; count: number }[];
}

export interface BotButton {
  id: string;
  label: string;
  action: string;
}

export interface Message {
  _id: string;
  conversation: string;
  senderModel: string;
  sender: any;
  content: string;
  contentType: string;
  createdAt: string;
  metadata?: {
    systemAction?: string;
    isAutomated?: boolean;
    buttons?: BotButton[];
    selectedButtonId?: string | null;
    reservationCards?: {
      reservationId: string;
      carBrand: string;
      carSubBrand: string;
      carImage: string;
      startDate: string;
      returnDate: string;
      status: string;
      totalPrice: number;
      agencyName: string;
      city: string;
    }[];
  };
}

export const createConversation = () => {
  return axiosInstance.post<Conversation>('/api/conversations');
};

// `channel` scopes the result to one chat channel. The bubble/resume path must
// always ask for 'support' so it can never land the client in an agency thread
// (see specs/initiatives/2026-07-agency-client-chat.md).
// 'all' is used ONLY by the two-section inbox page, which groups by channel itself.
export const fetchMyConversations = (channel: ChatChannel | 'all' = 'support') => {
  return axiosInstance.get<Conversation[]>('/api/conversations/my', { params: { channel } });
};

// The detail call carries `canWrite` on agency threads — the list payload does not.
export const fetchConversation = (conversationId: string) => {
  return axiosInstance.get<Conversation>(`/api/conversations/${conversationId}`);
};

export const fetchMessages = (conversationId: string, params?: { before?: string; limit?: number }) => {
  return axiosInstance.get<{ messages: Message[]; hasMore: boolean }>(
    `/api/conversations/${conversationId}/messages`,
    { params }
  );
};

export const sendMessage = (conversationId: string, content: string) => {
  return axiosInstance.post<Message>(
    `/api/conversations/${conversationId}/messages`,
    { content }
  );
};

export const markRead = (conversationId: string, messageId: string) => {
  return axiosInstance.post(`/api/conversations/${conversationId}/read`, { messageId });
};

export const sendBotResponse = (conversationId: string, buttonId: string) => {
  return axiosInstance.post(`/api/conversations/${conversationId}/bot-response`, { buttonId });
};

export const rateConversation = (conversationId: string, rating: number) => {
  return axiosInstance.patch(`/api/conversations/${conversationId}/rate`, { rating });
};
