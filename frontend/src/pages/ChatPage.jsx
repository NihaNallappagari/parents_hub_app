import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { X, MapPin } from "lucide-react";
import { getUser } from "../api/auth";
import { getThread, sendMessage } from "../api/messages";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { usePolling } from "../hooks/usePolling";
import Avatar from "../ui/Avatar";
import MessageBubble from "../components/chat/MessageBubble";
import ChatComposer from "../components/chat/ChatComposer";

export default function ChatPage() {
  const { userId } = useParams();
  const { token } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [otherUser, setOtherUser] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const bottomRef = useRef(null);

  useEffect(() => {
    getUser(userId)
      .then(setOtherUser)
      .catch((err) => {
        toast.error(err.message);
        navigate("/feed");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  usePolling(
    () => {
      getThread(token, userId)
        .then(setMsgs)
        .catch(() => {});
    },
    5000,
    [token, userId]
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  const handleSend = async (text) => {
    try {
      await sendMessage(token, userId, text);
      getThread(token, userId).then(setMsgs);
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!otherUser) {
    return <div className="bg-white rounded-xl shadow-soft p-12 text-center text-stone-400 text-sm">Loading…</div>;
  }

  return (
    <div className="bg-white rounded-xl shadow-soft flex flex-col" style={{ height: "calc(100vh - 104px)" }}>
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
        <button onClick={() => navigate("/feed")} className="text-stone-400 hover:text-stone-700">
          <X size={20} />
        </button>
        <Avatar user={otherUser} />
        <div>
          <p className="font-semibold text-stone-900">{otherUser.display_name}</p>
          <p className="text-xs text-stone-500 flex items-center gap-1">
            <MapPin size={11} />
            {otherUser.location?.city}, {otherUser.location?.state}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-3">
        {msgs.length === 0 && <p className="text-center text-stone-400 text-sm mt-10">No messages yet. Say hello!</p>}
        {msgs.map((m) => (
          <MessageBubble key={m.id} message={m} isOwn={m.from_id === token} />
        ))}
        <div ref={bottomRef} />
      </div>

      <ChatComposer onSend={handleSend} />
    </div>
  );
}
