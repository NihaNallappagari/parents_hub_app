import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function NotFound() {
  const { isAuthed } = useAuth();
  return <Navigate to={isAuthed ? "/feed" : "/login"} replace />;
}
