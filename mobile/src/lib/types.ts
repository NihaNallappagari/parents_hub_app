export type Priority = "Emergency Medical" | "Important" | "General";

export interface Kid {
  age: number;
}

export interface PublicUser {
  id: string;
  display_name: string;
  profile_picture: string;
  location: { city: string; state: string };
  kids: Kid[];
  trust_score: number;
  kudos_count: number;
  blocked_by_me?: boolean;
}

export interface Me extends PublicUser {
  name: string;
  email: string;
  phone: string;
  location: { city: string; state: string; zip: string };
}

export interface Comment {
  id: string;
  author: PublicUser;
  content: string;
  created_at: number;
}

export interface Helper extends PublicUser {
  offered_at: number;
}

export interface Post {
  id: string;
  author: PublicUser;
  content: string;
  priority: Priority;
  radius: number;
  tags: string[];
  age_range: [number, number] | null;
  comments: Comment[];
  helpers: Helper[];
  i_can_help: boolean;
  shares: number;
  completed: boolean;
  kudos: PublicUser | null;
  kudos_stars: number | null;
  distance_miles: number | null;
  created_at: number;
  expires_at: number;
}

export interface Message {
  id: string;
  from_id: string;
  to_id: string;
  content: string;
  created_at: number;
  read_at: number | null;
}

export interface Conversation {
  user: PublicUser;
  last_message: { content: string; created_at: number; from_me: boolean };
  unread: number;
}

export type NotificationType =
  | "new_post"
  | "comment"
  | "help_offer"
  | "help_withdrawn"
  | "share"
  | "kudos"
  | "message";

export interface AppNotification {
  id: string;
  type: NotificationType;
  content: string;
  post_id: string | null;
  related_user_id: string | null;
  created_at: number;
  read: boolean;
}

export interface Stats {
  parents_nearby: number;
  open_posts: number;
}

export type ReportReason = "spam" | "harassment" | "inappropriate" | "unsafe" | "scam" | "other";
export type ReportTarget = "post" | "comment" | "user" | "message";
