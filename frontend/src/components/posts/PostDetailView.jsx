import { useState, useEffect, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Pencil, Trash2, Share2, X, MapPin, Clock, CheckCircle, MessageSquare } from "lucide-react";
import { getPost, sharePost, completePost, deletePost } from "../../api/posts";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { timeAgo, timeLeft } from "../../lib/time";
import Avatar from "../../ui/Avatar";
import Button from "../../ui/Button";
import ConfirmDialog from "../../ui/ConfirmDialog";
import PriorityBadge from "./PriorityBadge";
import CommentThread from "./CommentThread";

export default function PostDetailView({ postId, onClose }) {
  const { token } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [resolving, setResolving] = useState(false);

  const fetchPost = useCallback(async () => {
    try {
      const d = await getPost(postId);
      setPost(d);
    } catch (err) {
      toast.error(err.message);
      onClose();
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId]);

  useEffect(() => {
    setLoading(true);
    fetchPost();
    // Re-fetch on every navigation to this post, not just when postId changes —
    // this view stays mounted as the "background" behind edit/comment modal
    // routes, so a save/delete elsewhere needs a fresh key to know to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPost, location.key]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-16 text-stone-400 text-sm">Loading…</div>
    );
  }
  if (!post) return null;

  const isAuthor = post.author.id === token;

  const handleShare = async () => {
    const text = `${post.author.display_name} needs help: "${post.content}"`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "ParentsHub request", text });
      } else {
        await navigator.clipboard.writeText(text);
        toast.success("Copied to clipboard!");
      }
      await sharePost(post.id, token);
      fetchPost();
    } catch (err) {
      if (err.name !== "AbortError") toast.error(err.message);
    }
  };

  const handleResolve = async () => {
    setResolving(true);
    try {
      await completePost(post.id, token);
      toast.success("Marked as resolved.");
      fetchPost();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setResolving(false);
    }
  };

  const handleGiveKudos = async (kudosUserId, stars) => {
    await completePost(post.id, token, { kudosUserId, stars });
    toast.success("Kudos given — post resolved.");
    fetchPost();
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deletePost(post.id, token);
      setConfirmDelete(false);
      toast.success("Post deleted.");
      navigate("/feed");
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 shrink-0">
        <h2 className="font-display font-semibold text-lg text-stone-900">Request Details</h2>
        <div className="flex items-center gap-2">
          {isAuthor && !post.completed && (
            <>
              <button
                onClick={() =>
                  navigate(`/posts/${post.id}/edit`, { state: { backgroundLocation: { pathname: `/posts/${post.id}` } } })
                }
                className="p-2 text-stone-400 hover:text-accent-600 hover:bg-accent-50 rounded-lg transition"
              >
                <Pencil size={18} />
              </button>
              <button
                onClick={() => setConfirmDelete(true)}
                className="p-2 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
              >
                <Trash2 size={18} />
              </button>
            </>
          )}
          <button onClick={handleShare} className="p-2 text-stone-400 hover:text-accent-600 hover:bg-accent-50 rounded-lg transition">
            <Share2 size={18} />
          </button>
          <button onClick={onClose} className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition">
            <X size={20} />
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
        <div className="w-full md:w-[55%] max-h-[45vh] md:max-h-none border-b md:border-b-0 md:border-r border-stone-100 overflow-y-auto p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Avatar user={post.author} size="lg" onClick={() => navigate(`/profile/${post.author.id}`)} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  className="font-semibold text-stone-900 hover:underline"
                  onClick={() => navigate(`/profile/${post.author.id}`)}
                >
                  {post.author.display_name}
                </button>
                <PriorityBadge priority={post.priority} />
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-400 mt-0.5 flex-wrap">
                <MapPin size={11} />
                {post.author.location.city}, {post.author.location.state}
                <span>·</span>
                {timeAgo(post.created_at)}
              </div>
            </div>
          </div>

          <p className="text-stone-800 leading-relaxed">{post.content}</p>

          {post.tags?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {post.tags.map((t, i) => (
                <span key={i} className="text-xs px-3 py-1 bg-accent-50 text-accent-700 rounded-full">
                  #{t}
                </span>
              ))}
            </div>
          )}

          {post.age_range && (
            <span className="text-xs text-stone-500 bg-stone-50 border border-stone-200 px-3 py-1 rounded-full inline-block">
              👶 Kids ages {post.age_range[0]}–{post.age_range[1]}
            </span>
          )}

          <div className="flex items-center gap-3 text-xs text-stone-500 pt-2 border-t border-stone-100">
            <span className="flex items-center gap-1">
              <MapPin size={12} />
              {post.radius} mile radius
            </span>
            <span className="flex items-center gap-1">
              <Clock size={12} />
              {timeLeft(post.expires_at)}
            </span>
            <span className="flex items-center gap-1">
              <Share2 size={12} />
              {post.shares} shares
            </span>
          </div>

          {post.completed && (
            <div className="flex items-center gap-2 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl">
              <CheckCircle size={18} className="text-emerald-600" />
              <span className="text-sm text-emerald-800 font-semibold">
                Resolved{post.kudos ? ` · Kudos to ${post.kudos.display_name}` : ""}
              </span>
            </div>
          )}

          {isAuthor && !post.completed && (
            <Button variant="success" className="w-full" size="lg" loading={resolving} onClick={handleResolve}>
              <CheckCircle size={18} /> Mark as Resolved
            </Button>
          )}

          {!isAuthor && (
            <Button className="w-full" size="lg" onClick={() => navigate(`/messages/${post.author.id}`)}>
              <MessageSquare size={18} /> Message {post.author.display_name}
            </Button>
          )}
        </div>

        <CommentThread post={post} isAuthor={isAuthor} onCommentAdded={fetchPost} onGiveKudos={handleGiveKudos} />
      </div>

      {confirmDelete && (
        <ConfirmDialog
          title="Delete this post?"
          message="This cannot be undone. The post and its comments will be permanently removed."
          confirmLabel="Delete"
          danger
          loading={deleting}
          onConfirm={handleDelete}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </>
  );
}
