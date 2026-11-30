import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getUser } from "../api/auth";
import { listUserPosts } from "../api/posts";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import Card from "../ui/Card";
import ProfileHeader from "../components/profile/ProfileHeader";
import UserPostList from "../components/profile/UserPostList";

export default function ProfilePage() {
  const { userId: paramUserId } = useParams();
  const { token } = useAuth();
  const toast = useToast();
  const userId = paramUserId || token;

  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([getUser(userId), listUserPosts(userId)])
      .then(([u, p]) => {
        setUser(u);
        setPosts(p.filter((post) => post.author.id === userId));
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (loading || !user) {
    return <div className="bg-white rounded-xl shadow-soft p-12 text-center text-stone-400 text-sm">Loading profile…</div>;
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-accent-500 to-accent-700" />
        <ProfileHeader user={user} postCount={posts.length} />
      </Card>

      <Card>
        <div className="px-6 py-4 border-b border-stone-100">
          <h3 className="font-display font-bold text-stone-900">Posts ({posts.length})</h3>
        </div>
        <UserPostList posts={posts} />
      </Card>
    </div>
  );
}
