import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Send, MessageSquare, Award, Loader2 } from "lucide-react";
import { addComment } from "../../api/posts";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { timeAgo } from "../../lib/time";
import Avatar from "../../ui/Avatar";
import Input from "../../ui/Input";
import Button from "../../ui/Button";
import StarRating from "../../ui/StarRating";
import EmptyState from "../../ui/EmptyState";

export default function CommentThread({ post, isAuthor, onCommentAdded, onGiveKudos }) {
  const { token } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [comment, setComment] = useState("");
  const [posting, setPosting] = useState(false);
  const [kudosFor, setKudosFor] = useState(null);
  const [kudosStars, setKudosStars] = useState(5);
  const [kudosLoading, setKudosLoading] = useState(false);

  const handleComment = async () => {
    if (!comment.trim()) return;
    setPosting(true);
    try {
      await addComment(post.id, token, comment);
      setComment("");
      onCommentAdded();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleGiveKudos = async (commenterId) => {
    setKudosLoading(true);
    try {
      await onGiveKudos(commenterId, kudosStars);
      setKudosFor(null);
      setKudosStars(5);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setKudosLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="px-5 py-3 border-b border-stone-100 shrink-0">
        <h3 className="font-display font-semibold text-stone-800">Comments ({post.comments.length})</h3>
      </div>
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {post.comments.length === 0 ? (
          <EmptyState icon={<MessageSquare size={32} />} description="No comments yet. Be the first to help!" />
        ) : (
          post.comments.map((c) => (
            <div key={c.id} className="flex gap-3">
              <Avatar user={c.author} size="sm" onClick={() => navigate(`/profile/${c.author.id}`)} />
              <div className="flex-1">
                <div className="bg-stone-50 rounded-xl px-3 py-2">
                  <div className="flex items-center gap-2 mb-1">
                    <button
                      className="font-semibold text-xs text-stone-800 hover:underline"
                      onClick={() => navigate(`/profile/${c.author.id}`)}
                    >
                      {c.author.display_name}
                    </button>
                    <span className="text-xs text-stone-400">{timeAgo(c.created_at)}</span>
                  </div>
                  <p className="text-sm text-stone-700">{c.content}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    {!isAuthor && c.author.id !== token && (
                      <button
                        onClick={() => navigate(`/messages/${c.author.id}`)}
                        className="text-xs text-accent-600 hover:underline"
                      >
                        Message privately
                      </button>
                    )}
                    {isAuthor && c.author.id !== token && !post.completed && (
                      <button
                        onClick={() => {
                          setKudosFor(kudosFor === c.author.id ? null : c.author.id);
                          setKudosStars(5);
                        }}
                        className="text-xs text-amber-600 hover:text-amber-700 font-medium flex items-center gap-1"
                      >
                        <Award size={12} /> Give Kudos
                      </button>
                    )}
                  </div>
                </div>
                {kudosFor === c.author.id && (
                  <div className="mt-2 ml-1 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                    <p className="text-xs font-semibold text-stone-700 mb-2">Rate {c.author.display_name}'s help</p>
                    <div className="flex items-center gap-2 mb-3">
                      <StarRating value={kudosStars} onChange={setKudosStars} size={22} />
                      <span className="text-xs text-stone-500">{kudosStars}/5</span>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" className="flex-1" onClick={() => setKudosFor(null)}>
                        Cancel
                      </Button>
                      <Button
                        variant="kudos"
                        size="sm"
                        className="flex-1"
                        loading={kudosLoading}
                        onClick={() => handleGiveKudos(c.author.id)}
                      >
                        Give Kudos &amp; Resolve
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
      {!post.completed && (
        <div className="p-4 border-t border-stone-100 shrink-0">
          <div className="flex gap-2">
            <Input
              className="flex-1 rounded-full"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Write a comment…"
              onKeyDown={(e) => e.key === "Enter" && handleComment()}
            />
            <button
              onClick={handleComment}
              disabled={posting}
              className="w-11 h-11 rounded-full bg-accent-600 hover:bg-accent-700 disabled:opacity-50 text-white flex items-center justify-center transition shrink-0"
            >
              {posting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
