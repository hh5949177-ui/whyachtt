export interface Role {
  id: number;
  name: string;
  display_name: string;
  color: string;
  priority: number;
  description?: string;
  badge_style?: string;
}

export interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  status_message: string | null;
  phone: string | null;
  is_verified: boolean;
  verification_type: string | null;
  role_id: number;
  role?: Role;
  theme: string;
  warning_count: number;
  is_suspended: boolean;
  suspended_until: string | null;
  suspension_reason: string | null;
  created_at: string;
  last_seen: string;
}

export interface Conversation {
  id: string;
  type: "private" | "group" | "channel";
  name: string | null;
  description: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  is_suspended: boolean;
  suspended_until: string | null;
  suspension_reason: string | null;
  created_by: string | null;
  created_at: string;
  last_message?: Message;
  unread_count?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  type: "text" | "image" | "video" | "document" | "audio" | "sticker";
  file_url: string | null;
  file_name: string | null;
  file_size: number | null;
  reply_to: string | null;
  is_edited: boolean;
  created_at: string;
  sender?: Profile;
}

export interface Warning {
  id: string;
  user_id: string;
  issued_by: string;
  reason: string;
  is_fullscreen: boolean;
  created_at: string;
}

export interface Appeal {
  id: string;
  user_id: string;
  type: "account" | "group" | "channel";
  target_id: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
}
