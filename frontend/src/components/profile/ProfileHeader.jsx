import { MapPin, MessageSquare } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import KidsAgeChips from "./KidsAgeChips";

export default function ProfileHeader({ user, postCount }) {
  const navigate = useNavigate();
  const { token } = useAuth();
  const isOwnProfile = user.id === token;

  return (
    <div className="px-6 pb-5">
      <div className="-mt-10 mb-4 flex items-end justify-between">
        <Avatar user={user} size="xl" className="border-4 border-white shadow-softLg" />
        {!isOwnProfile && (
          <Button onClick={() => navigate(`/messages/${user.id}`)}>
            <MessageSquare size={16} /> Message
          </Button>
        )}
      </div>
      <h1 className="text-2xl font-display font-bold text-stone-900">{user.display_name}</h1>
      <p className="text-stone-500 text-sm flex items-center gap-1 mt-1">
        <MapPin size={14} />
        {user.location.city}, {user.location.state}
      </p>

      <div className={`grid gap-4 mt-5 pt-4 border-t border-stone-100 ${user.kudos_count > 0 ? "grid-cols-3" : "grid-cols-2"}`}>
        <div className="text-center">
          <p className="text-2xl font-bold text-stone-900">{postCount}</p>
          <p className="text-xs text-stone-500 mt-0.5">Posts</p>
        </div>
        <div className="text-center">
          <p className="text-2xl font-bold text-stone-900">{user.kudos_count || 0}</p>
          <p className="text-xs text-stone-500 mt-0.5">Kudos received</p>
        </div>
        {user.kudos_count > 0 && (
          <div className="text-center">
            <p className="text-2xl font-bold text-amber-500">{(user.trust_score || 0).toFixed(1)} ★</p>
            <p className="text-xs text-stone-500 mt-0.5">Avg rating</p>
          </div>
        )}
      </div>

      <KidsAgeChips kids={user.kids} />
    </div>
  );
}
