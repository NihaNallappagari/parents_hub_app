import Constants from "expo-constants";
import { Platform } from "react-native";
import type {
  AppNotification, Comment, Conversation, Me, Message, Post, Priority, PublicUser,
  ReportReason, ReportTarget, Stats,
} from "./types";

/**
 * Where the backend lives.
 * - EXPO_PUBLIC_API_URL wins if set (use it for a deployed backend).
 * - In development on a phone, "localhost" would mean the phone itself, so we swap in
 *   the IP of the computer running `expo start` (taken from the dev server address).
 * - The Android emulator reaches the host computer at 10.0.2.2.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const configured: string = Constants.expoConfig?.extra?.apiUrl ?? "http://localhost:8000";
  if (Platform.OS === "web" || !/localhost|127\.0\.0\.1/.test(configured)) return configured;
  const devHost = Constants.expoConfig?.hostUri?.split(":")[0];
  if (devHost && devHost !== "localhost" && devHost !== "127.0.0.1") {
    return configured.replace(/localhost|127\.0\.0\.1/, devHost);
  }
  if (Platform.OS === "android") return configured.replace(/localhost|127\.0\.0\.1/, "10.0.2.2");
  return configured;
}

export const API_URL = resolveApiUrl();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Called when the server says the session is no longer valid, so the app can sign out. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Params = Record<string, string | number | undefined | null>;

async function request<T>(method: string, path: string, body?: unknown, params?: Params): Promise<T> {
  let url = `${API_URL}${path}`;
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join("&");
    if (qs) url += `?${qs}`;
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let res: Response;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("Can't reach ParentsHub. Check your connection and try again.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && authToken && !path.startsWith("/auth/")) onUnauthorized?.();
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d: { msg: string }) => d.msg).join("\n")
      : data.detail;
    throw new ApiError(detail || "Something went wrong. Please try again.", res.status);
  }
  return data as T;
}

const get = <T>(path: string, params?: Params) => request<T>("GET", path, undefined, params);
const post = <T>(path: string, body: unknown = {}) => request<T>("POST", path, body);
const patch = <T>(path: string, body: unknown = {}) => request<T>("PATCH", path, body);
const del = <T>(path: string, body?: unknown) => request<T>("DELETE", path, body);

export interface Coords {
  lat: number;
  lng: number;
}

export interface RegisterPayload {
  name: string;
  email: string;
  display_name: string;
  password: string;
  phone: string;
  location: { address: string; city: string; state: string; zip: string };
  kids: { age: number }[];
}

export interface PostPayload {
  content: string;
  priority: Priority;
  radius: number;
  tags: string[];
  age_range: [number, number] | null;
}

export const api = {
  // Auth
  register: (payload: RegisterPayload) => post<{ email_sent: boolean }>("/auth/register", payload),
  verifyOtp: (email: string, code: string) =>
    post<{ user: Me; token: string }>("/auth/verify-otp", { email, code }),
  resendOtp: (email: string) => post<{ email_sent: boolean }>("/auth/resend-otp", { email }),
  login: (email: string, password: string) => post<{ user: Me; token: string }>("/auth/login", { email, password }),
  logout: () => post("/auth/logout"),

  // Me
  me: () => get<Me>("/me"),
  updateMe: (patchBody: Partial<Pick<Me, "display_name" | "profile_picture" | "kids">>) => patch<Me>("/me", patchBody),
  deleteMe: (password: string) => del<{ deleted: boolean }>("/me", { password }),
  registerPushToken: (token: string, platform: string) => post("/me/push-token", { token, platform }),
  removePushToken: (token: string) => del("/me/push-token", { token, platform: "" }),
  blocked: () => get<PublicUser[]>("/me/blocks"),

  // Users
  user: (id: string) => get<PublicUser>(`/users/${id}`),
  block: (id: string) => post(`/users/${id}/block`),
  unblock: (id: string) => del(`/users/${id}/block`),
  report: (target_type: ReportTarget, target_id: string, reason: ReportReason, details: string) =>
    post("/reports", { target_type, target_id, reason, details }),

  // Posts
  feed: (radius: number, coords: Coords | null) =>
    get<Post[]>("/posts", { radius, lat: coords?.lat, lng: coords?.lng }),
  userPosts: (authorId: string) => get<Post[]>("/posts", { author_id: authorId }),
  post: (id: string) => get<Post>(`/posts/${id}`),
  createPost: (payload: PostPayload) => post<Post>("/posts", payload),
  updatePost: (id: string, payload: PostPayload) => patch<Post>(`/posts/${id}`, payload),
  deletePost: (id: string) => del(`/posts/${id}`),
  comment: (id: string, content: string) => post<Comment>(`/posts/${id}/comments`, { content }),
  offerHelp: (id: string) => post<Post>(`/posts/${id}/help`),
  withdrawHelp: (id: string) => del<Post>(`/posts/${id}/help`),
  share: (id: string) => post<{ shares: number }>(`/posts/${id}/share`),
  complete: (id: string, kudosUserId: string | null, stars: number) =>
    post<Post>(`/posts/${id}/complete`, { kudos_user_id: kudosUserId, stars }),

  // Messages
  conversations: () => get<Conversation[]>("/conversations"),
  thread: (otherId: string) => get<Message[]>(`/messages/${otherId}`),
  sendMessage: (toId: string, content: string) => post<Message>("/messages", { to_id: toId, content }),

  // Notifications + stats
  notifications: () => get<AppNotification[]>("/notifications"),
  markRead: (id: string) => patch(`/notifications/${id}/read`),
  markAllRead: () => post("/notifications/read-all"),
  stats: (radius: number, coords: Coords | null) =>
    get<Stats>("/stats", { radius, lat: coords?.lat, lng: coords?.lng }),
};

/** City/state for a US ZIP, to pre-fill the signup form. */
export async function lookupZip(zip: string): Promise<{ city: string; state: string } | null> {
  try {
    const res = await fetch(`https://api.zippopotam.us/us/${zip}`);
    if (!res.ok) return null;
    const data = await res.json();
    const place = data.places?.[0];
    return place ? { city: place["place name"], state: place["state abbreviation"] } : null;
  } catch {
    return null;
  }
}
