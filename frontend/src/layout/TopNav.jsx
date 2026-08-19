import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Bell, Users, Plus, Home, Search } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { listNotifications } from "../api/notifications";
import { usePolling } from "../hooks/usePolling";
import Avatar from "../ui/Avatar";

export default function TopNav() {
  const { currentUser, token } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);

  usePolling(
    () => {
      listNotifications(token)
        .then((notifs) => setUnreadCount(notifs.filter((n) => !n.read).length))
        .catch(() => {});
    },
    10000,
    [token]
  );

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + "/");

  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 bg-white/90 backdrop-blur-sm border-b border-stone-200">
      <div className="max-w-6xl mx-auto px-4 h-full flex items-center gap-4">
        <Link to="/feed" className="flex items-center gap-2 text-accent-700 font-display font-bold text-xl shrink-0">
          <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center text-lg shadow-soft shrink-0">
            👨‍👩‍👧‍👦
          </span>
          <span className="hidden sm:block">ParentsHub</span>
        </Link>

        <div className="flex-1 max-w-xs hidden md:block">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              className="w-full pl-9 pr-3 py-2 bg-stone-100 rounded-full text-sm outline-none focus:ring-2 focus:ring-accent-400/40"
              placeholder="Search posts…"
              readOnly
            />
          </div>
        </div>

        <nav className="flex items-center gap-1 ml-auto">
          <NavTab icon={<Home size={20} />} label="Feed" active={isActive("/feed")} onClick={() => navigate("/feed")} />
          <NavTab
            icon={
              <div className="relative">
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </div>
            }
            label="Alerts"
            active={isActive("/notifications")}
            onClick={() => navigate("/notifications")}
          />
          <NavTab icon={<Users size={20} />} label="Profile" active={isActive("/profile")} onClick={() => navigate("/profile")} />
        </nav>

        <button
          onClick={() => navigate("/feed/new", { state: { backgroundLocation: { pathname: "/feed" } } })}
          className="flex items-center gap-2 bg-accent-600 hover:bg-accent-700 text-white px-4 py-2 rounded-full text-sm font-semibold transition shrink-0 shadow-soft"
        >
          <Plus size={16} /> <span className="hidden sm:block">New Post</span>
        </button>

        <button onClick={() => navigate("/profile")} className="shrink-0" title="Your profile">
          <Avatar user={currentUser} size="sm" />
        </button>
      </div>
    </header>
  );
}

function NavTab({ icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-0.5 px-4 py-2 rounded-lg text-xs font-medium transition ${
        active ? "text-accent-700 bg-accent-50" : "text-stone-500 hover:text-stone-800 hover:bg-stone-100"
      }`}
    >
      {icon}
      <span className="hidden sm:block">{label}</span>
    </button>
  );
}
