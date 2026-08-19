import { useNavigate, useLocation } from "react-router-dom";
import { MapPin, Clock, MessageSquare, Share2, CheckCircle } from "lucide-react";
import { timeAgo, hoursLeft } from "../../lib/time";
import Avatar from "../../ui/Avatar";
import PriorityBadge from "./PriorityBadge";

export default function PostCard({ post }) {
  const navigate = useNavigate();
  const location = useLocation();
  const left = hoursLeft(post.expires_at);

  const openDetail = () => navigate(`/feed/post/${post.id}`, { state: { backgroundLocation: location } });
  const openProfile = (e) => {
    e.stopPropagation();
    navigate(`/profile/${post.author.id}`);
  };

  return (
    <article
      className="bg-white rounded-xl shadow-soft hover:shadow-softLg transition-shadow cursor-pointer"
      onClick={openDetail}
    >
      <div className="px-5 pt-4 pb-3 flex items-start gap-3">
        <Avatar user={post.author} onClick={openProfile} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button className="font-semibold text-stone-900 hover:text-accent-700 hover:underline text-sm" onClick={openProfile}>
              {post.author.display_name}
            </button>
            <PriorityBadge priority={post.priority} />
          </div>
          <div className="flex items-center gap-2 text-xs text-stone-400 mt-0.5 flex-wrap">
            <MapPin size={11} />
            {post.author.location.city}, {post.author.location.state}
            <span>·</span>
            <Clock size={11} />
            {timeAgo(post.created_at)}
            <span>·</span>
            <span>{post.radius}mi radius</span>
            {left <= 6 && <span className="text-amber-600 font-semibold">· {left}h left</span>}
          </div>
        </div>
      </div>

      <div className="px-5 pb-3">
        <p className="text-stone-800 text-sm leading-relaxed">
          {post.content.length > 200 ? post.content.slice(0, 200) + "…" : post.content}
        </p>
        {post.content.length > 200 && <span className="text-xs text-accent-600 font-medium hover:underline">See more</span>}
      </div>

      {post.tags?.length > 0 && (
        <div className="px-5 pb-3 flex flex-wrap gap-1.5">
          {post.tags.map((t, i) => (
            <span key={i} className="text-xs text-accent-700 bg-accent-50 px-2.5 py-0.5 rounded-full font-medium">
              #{t}
            </span>
          ))}
        </div>
      )}

      {post.age_range && (
        <div className="px-5 pb-3">
          <span className="text-xs text-stone-500 bg-stone-50 border border-stone-200 px-2.5 py-1 rounded-full">
            👶 Kids ages {post.age_range[0]}–{post.age_range[1]}
          </span>
        </div>
      )}

      {post.completed && (
        <div className="mx-5 mb-3 flex items-center gap-2 px-3 py-2 bg-emerald-50 border border-emerald-200 rounded-lg">
          <CheckCircle size={15} className="text-emerald-600 shrink-0" />
          <span className="text-xs text-emerald-800 font-semibold">Resolved · Kudos to @{post.kudos?.display_name}</span>
        </div>
      )}

      <div className="px-5 py-3 border-t border-stone-100 flex items-center gap-6 text-xs text-stone-500">
        <span className="flex items-center gap-1.5">
          <MessageSquare size={15} /> {post.comments?.length || 0} comments
        </span>
        <span className="flex items-center gap-1.5">
          <Share2 size={15} /> {post.shares || 0} shares
        </span>
      </div>
    </article>
  );
}
