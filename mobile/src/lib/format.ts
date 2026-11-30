import type { Priority } from "./types";

export function timeAgo(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(ts).toLocaleDateString();
}

export function expiresIn(ts: number): string {
  const m = Math.floor((ts - Date.now()) / 60000);
  if (m <= 0) return "expired";
  if (m < 60) return `${m}m left`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h left`;
  return `${Math.floor(h / 24)}d left`;
}

export function distanceLabel(miles: number | null): string | null {
  if (miles == null) return null;
  return miles <= 0.5 ? "< 1 mi away" : `~${miles} mi away`;
}

export function kidsLabel(kids: { age: number }[]): string {
  if (!kids.length) return "";
  const ages = [...kids].map((k) => k.age).sort((a, b) => a - b);
  return `Kids: ${ages.map((a) => (a === 0 ? "<1" : String(a))).join(", ")}`;
}

export const PRIORITY_INFO: Record<Priority, { label: string; hint: string; expiry: string; color: string; bg: string; icon: string }> = {
  "Emergency Medical": {
    label: "Emergency Medical",
    hint: "Urgent health need",
    expiry: "24 hours",
    color: "#b91c1c",
    bg: "#fee2e2",
    icon: "medkit",
  },
  Important: {
    label: "Important",
    hint: "Time-sensitive",
    expiry: "48 hours",
    color: "#b45309",
    bg: "#fef3c7",
    icon: "alert-circle",
  },
  General: {
    label: "General",
    hint: "Questions, swaps, borrowing",
    expiry: "7 days",
    color: "#1d4ed8",
    bg: "#dbeafe",
    icon: "chatbubble-ellipses",
  },
};

export const PRIORITIES: Priority[] = ["Emergency Medical", "Important", "General"];
