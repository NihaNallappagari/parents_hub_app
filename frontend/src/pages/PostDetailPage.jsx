import { useParams, useNavigate } from "react-router-dom";
import PostDetailView from "../components/posts/PostDetailView";

export default function PostDetailPage() {
  const { postId } = useParams();
  const navigate = useNavigate();

  return (
    <div className="bg-white rounded-xl shadow-soft flex flex-col overflow-hidden" style={{ height: "calc(100vh - 104px)" }}>
      <PostDetailView postId={postId} onClose={() => navigate("/feed")} />
    </div>
  );
}
