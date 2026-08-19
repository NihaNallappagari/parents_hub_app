import { useParams, useNavigate, useLocation } from "react-router-dom";
import Modal from "../../ui/Modal";
import PostDetailView from "./PostDetailView";

export default function PostDetailModal() {
  const { postId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const close = () => navigate(location.state?.backgroundLocation?.pathname || "/feed");

  return (
    <Modal bare onClose={close} maxWidth="max-w-4xl">
      <PostDetailView postId={postId} onClose={close} />
    </Modal>
  );
}
