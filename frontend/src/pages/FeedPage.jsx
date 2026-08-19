import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, Info, MessageSquare, Users, MapPin } from "lucide-react";
import { listPosts } from "../api/posts";
import { useAuth } from "../context/AuthContext";
import { useGeo } from "../context/GeoContext";
import { usePolling } from "../hooks/usePolling";
import { useToast } from "../context/ToastContext";
import Card from "../ui/Card";
import Select from "../ui/Select";
import Button from "../ui/Button";
import Avatar from "../ui/Avatar";
import EmptyState from "../ui/EmptyState";
import { SkeletonCard } from "../ui/Skeleton";
import PostCard from "../components/posts/PostCard";

const RADII = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50];

export default function FeedPage() {
  const { currentUser, token } = useAuth();
  const { coords, usingFallback } = useGeo();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const radius = Number(searchParams.get("radius")) || 20;

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  usePolling(
    () => {
      listPosts(token, radius, coords)
        .then(setPosts)
        .catch((err) => toast.error(err.message))
        .finally(() => setLoading(false));
    },
    15000,
    [token, radius, coords?.lat, coords?.lng]
  );

  const openComposer = (presetPriority) =>
    navigate("/feed/new", { state: { backgroundLocation: { pathname: "/feed" }, presetPriority } });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <Avatar user={currentUser} />
          <button
            onClick={() => openComposer()}
            className="flex-1 text-left px-4 py-3 bg-stone-100 hover:bg-stone-200 rounded-full text-sm text-stone-500 transition"
          >
            What do you need, {currentUser?.display_name?.split(" ")[0]}?
          </button>
        </div>
        <div className="flex gap-3 mt-3 pt-3 border-t border-stone-100">
          <button
            onClick={() => openComposer("Emergency Medical")}
            className="flex items-center gap-2 text-sm text-stone-600 hover:text-accent-700 hover:bg-accent-50 px-3 py-1.5 rounded-lg transition"
          >
            <AlertCircle size={16} className="text-red-500" /> Emergency
          </button>
          <button
            onClick={() => openComposer("Important")}
            className="flex items-center gap-2 text-sm text-stone-600 hover:text-accent-700 hover:bg-accent-50 px-3 py-1.5 rounded-lg transition"
          >
            <Info size={16} className="text-amber-500" /> Important
          </button>
          <button
            onClick={() => openComposer("General")}
            className="flex items-center gap-2 text-sm text-stone-600 hover:text-accent-700 hover:bg-accent-50 px-3 py-1.5 rounded-lg transition"
          >
            <MessageSquare size={16} className="text-blue-500" /> General
          </button>
        </div>
      </Card>

      <Card className="px-4 py-3 flex items-center gap-3 text-sm">
        <MapPin size={16} className="text-accent-600 shrink-0" />
        <span className="text-stone-600 font-medium">Showing requests within</span>
        <Select
          value={radius}
          onChange={(e) => setSearchParams({ radius: e.target.value })}
          className="ml-auto w-36 !py-1.5"
        >
          {RADII.map((r) => (
            <option key={r} value={r}>
              {r} miles
            </option>
          ))}
        </Select>
      </Card>

      {usingFallback && (
        <div className="text-xs text-stone-500 bg-stone-100 border border-stone-200 rounded-lg px-4 py-2.5">
          Showing results near your saved address — enable location for more accurate results.
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : posts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={48} strokeWidth={1.5} />}
            title="No nearby requests"
            description="Be the first to post in your neighborhood!"
            action={
              <Button onClick={() => openComposer()} className="rounded-full">
                Create a request
              </Button>
            }
          />
        </Card>
      ) : (
        posts.map((post) => <PostCard key={post.id} post={post} />)
      )}
    </div>
  );
}
