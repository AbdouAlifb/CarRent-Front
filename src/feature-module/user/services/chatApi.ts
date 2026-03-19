// services/chatApi.ts — Client-side chat API calls
import axiosInstance from '../../../core/services/axiosInstance';

export interface Conversation {
  _id: string;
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

export const fetchMyConversations = () => {
  return axiosInstance.get<Conversation[]>('/api/conversations/my');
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
