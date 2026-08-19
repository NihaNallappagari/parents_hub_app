import { useNavigate } from "react-router-dom";
import { ChevronRight, MessageSquare } from "lucide-react";
import { timeAgo } from "../../lib/time";
import EmptyState from "../../ui/EmptyState";
import PriorityBadge from "../posts/PriorityBadge";

export default function UserPostList({ posts }) {
  const navigate = useNavigate();

  if (posts.length === 0) {
    return <EmptyState icon={<MessageSquare size={32} />} description="No posts yet" />;
  }

  return (
    <div className="divide-y divide-stone-100">
      {posts.map((post) => (
        <div
          key={post.id}
          className="px-6 py-4 hover:bg-stone-50 cursor-pointer transition"
          onClick={() => navigate(`/posts/${post.id}`)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-stone-800 line-clamp-2">{post.content}</p>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-stone-400">
                <span>{timeAgo(post.created_at)}</span>
                <PriorityBadge priority={post.priority} />
                {post.completed && <span className="text-emerald-600 font-semibold">✓ Resolved</span>}
              </div>
            </div>
            <ChevronRight size={16} className="text-stone-300 shrink-0 mt-1" />
          </div>
        </div>
      ))}
    </div>
  );
}
