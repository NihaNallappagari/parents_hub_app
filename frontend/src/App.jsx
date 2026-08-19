import { Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { GeoProvider } from "./context/GeoContext";
import ToastContainer from "./ui/ToastContainer";

import AppShell from "./layout/AppShell";
import AuthPage from "./pages/AuthPage";
import AuthForm from "./components/auth/AuthForm";
import OtpScreen from "./components/auth/OtpScreen";
import FeedPage from "./pages/FeedPage";
import PostDetailPage from "./pages/PostDetailPage";
import PostDetailModal from "./components/posts/PostDetailModal";
import PostForm from "./components/posts/PostForm";
import NotificationsPage from "./pages/NotificationsPage";
import ProfilePage from "./pages/ProfilePage";
import ChatPage from "./pages/ChatPage";
import NotFound from "./pages/NotFound";

function RequireAuth() {
  const { isAuthed } = useAuth();
  return isAuthed ? <Outlet /> : <Navigate to="/login" replace />;
}

function RequireGuest({ children }) {
  const { isAuthed } = useAuth();
  return isAuthed ? <Navigate to="/feed" replace /> : children;
}

function SplashLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-subtle">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center text-3xl shadow-softLg animate-pulse">
        👨‍👩‍👧‍👦
      </div>
    </div>
  );
}

function AppRoutes() {
  const location = useLocation();
  const { restoring } = useAuth();
  const backgroundLocation = location.state?.backgroundLocation;

  if (restoring) return <SplashLoader />;

  return (
    <>
      <Routes location={backgroundLocation || location}>
        <Route path="/" element={<Navigate to="/feed" replace />} />

        <Route path="/login" element={<RequireGuest><AuthPage><AuthForm mode="login" /></AuthPage></RequireGuest>} />
        <Route path="/signup" element={<RequireGuest><AuthPage><AuthForm mode="signup" /></AuthPage></RequireGuest>} />
        <Route path="/verify-email" element={<RequireGuest><AuthPage><OtpScreen /></AuthPage></RequireGuest>} />

        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route path="/feed" element={<FeedPage />} />
            <Route path="/feed/post/:postId" element={<PostDetailPage />} />
            <Route path="/feed/new" element={<Navigate to="/feed" replace />} />
            <Route path="/posts/:postId" element={<PostDetailPage />} />
            <Route path="/posts/:postId/edit" element={<Navigate to=".." replace />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/:userId" element={<ProfilePage />} />
            <Route path="/messages/:userId" element={<ChatPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>

      {backgroundLocation && (
        <Routes>
          <Route path="/feed/post/:postId" element={<PostDetailModal />} />
          <Route path="/feed/new" element={<PostForm mode="create" />} />
          <Route path="/posts/:postId/edit" element={<PostForm mode="edit" />} />
        </Routes>
      )}
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <GeoProvider>
          <ToastContainer />
          <AppRoutes />
        </GeoProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
