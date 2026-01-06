export interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  about?: string;
  isOnline?: boolean;
  lastSeen?: number;
}

export interface Message {
  id: string;
  text: string; // URL for images/files
  senderId: string;
  senderName?: string; // For channels
  timestamp: number;
  type: 'text' | 'image' | 'file' | 'system';
  status?: 'sent' | 'delivered' | 'read';
  fileName?: string;
  fileSize?: string;
}

export type ChatType = 'private' | 'channel' | 'group';

export interface Chat {
  id: string;
  type: ChatType;
  participants: string[];
  ownerId?: string; // For channels
  
  // Metadata for list display
  name?: string; // For channels/groups
  photoURL?: string; // For channels/groups
  description?: string; // For channels

  lastMessage?: {
    text: string;
    timestamp: number;
    senderId: string;
  };
  unreadCount?: number;
  
  // UI Helpers (Client-side only)
  contactName?: string;
  contactPhoto?: string;
  contactId?: string;
  contactAbout?: string;
}

export interface CallState {
  isActive: boolean;
  isIncoming: boolean;
  remoteUserId?: string;
  remoteUserName?: string;
  type: 'audio' | 'video';
}