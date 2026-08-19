import { useNavigate } from "react-router-dom";
import Modal from "../../ui/Modal";
import Button from "../../ui/Button";
import { timeAgo } from "../../lib/time";
import { TYPE_ICON, TYPE_LABEL } from "./NotificationRow";

export default function NotificationDetailModal({ notif, onClose }) {
  const navigate = useNavigate();
  const Icon = TYPE_ICON[notif.type] || TYPE_ICON.new_post;

  return (
    <Modal onClose={onClose} maxWidth="max-w-md" title={
      <span className="flex items-center gap-2">
        <span className="w-9 h-9 rounded-full bg-accent-100 text-accent-600 flex items-center justify-center">
          <Icon size={16} />
        </span>
        {TYPE_LABEL[notif.type] ?? "Notification"}
      </span>
    }>
      <div className="p-6">
        <p className="text-stone-800 leading-relaxed mb-4">{notif.content}</p>
        <p className="text-xs text-stone-400 mb-5">{timeAgo(notif.created_at)}</p>
        {notif.post_id && (
          <Button className="w-full" onClick={() => navigate(`/posts/${notif.post_id}`)}>
            View Post
          </Button>
        )}
        {notif.related_user_id && (
          <Button className="w-full" onClick={() => navigate(`/messages/${notif.related_user_id}`)}>
            View Conversation
          </Button>
        )}
      </div>
    </Modal>
  );
}
