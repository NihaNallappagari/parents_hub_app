import { Bell, MessageSquare, Share2, Award, Send } from "lucide-react";
import { timeAgo } from "../../lib/time";

const PREVIEW_LIMIT = 100;

export const TYPE_ICON = {
  new_post: Bell,
  comment: MessageSquare,
  share: Share2,
  kudos: Award,
  message: Send,
};

export const TYPE_LABEL = {
  new_post: "New Post",
  comment: "Comment",
  share: "Share",
  kudos: "Kudos",
  message: "Message",
};

export default function NotificationRow({ notif, onClick }) {
  const Icon = TYPE_ICON[notif.type] || Bell;
  return (
    <div
      onClick={onClick}
      className={`flex gap-4 px-6 py-4 cursor-pointer hover:bg-stone-50 transition ${!notif.read ? "bg-accent-50/60" : ""}`}
    >
      <div
        className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
          notif.read ? "bg-stone-100 text-stone-400" : "bg-accent-100 text-accent-600"
        }`}
      >
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm ${notif.read ? "text-stone-600" : "text-stone-900 font-semibold"}`}>
          {notif.content.length > PREVIEW_LIMIT ? notif.content.slice(0, PREVIEW_LIMIT) + "…" : notif.content}
        </p>
        <p className="text-xs text-stone-400 mt-0.5">{timeAgo(notif.created_at)}</p>
      </div>
      {!notif.read && <div className="shrink-0 w-2 h-2 bg-accent-600 rounded-full mt-2" />}
    </div>
  );
}
