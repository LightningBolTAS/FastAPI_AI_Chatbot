export interface Conversation {
  id: string;
  title: string;
  lastMessage?: string;
  updatedAt: any; // Firestore Timestamp
  userId: string;
}

export interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: any; // Firestore Timestamp
  conversationId: string;
}
