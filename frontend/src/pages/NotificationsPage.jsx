import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { listNotifications, markRead } from "../api/notifications";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Card from "../ui/Card";
import EmptyState from "../ui/EmptyState";
import NotificationRow from "../components/notifications/NotificationRow";
import NotificationDetailModal from "../components/notifications/NotificationDetailModal";

export default function NotificationsPage() {
  const { token } = useAuth();
  const toast = useToast();
  const [notifs, setNotifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    listNotifications(token)
      .then(setNotifs)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleClick = async (n) => {
    if (!n.read) {
      try {
        await markRead(n.id);
        setNotifs((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      } catch (err) {
        toast.error(err.message);
      }
    }
    setSelected({ ...n, read: true });
  };

  return (
    <>
      <Card>
        <div className="px-6 py-4 border-b border-stone-100">
          <h2 className="font-display font-bold text-lg text-stone-900">Notifications</h2>
        </div>
        <div className="divide-y divide-stone-100">
          {loading ? (
            <div className="py-16 text-center text-stone-400 text-sm">Loading…</div>
          ) : notifs.length === 0 ? (
            <EmptyState icon={<Bell size={40} strokeWidth={1.5} />} description="No notifications yet" />
          ) : (
            notifs.map((n) => <NotificationRow key={n.id} notif={n} onClick={() => handleClick(n)} />)
          )}
        </div>
      </Card>

      {selected && <NotificationDetailModal notif={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
