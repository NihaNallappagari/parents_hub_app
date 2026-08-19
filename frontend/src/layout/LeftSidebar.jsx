import { useLocation, useNavigate } from "react-router-dom";
import { Home, Bell, Users, LogOut, MapPin } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Card from "../ui/Card";
import Avatar from "../ui/Avatar";

export default function LeftSidebar() {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + "/");

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <aside className="hidden lg:flex flex-col gap-4 sticky top-20">
      <Card className="overflow-hidden">
        <div className="h-16 bg-gradient-to-r from-accent-500 to-accent-700" />
        <div className="px-4 pb-4">
          <div className="-mt-7 mb-3">
            <Avatar user={currentUser} size="md" className="border-2 border-white shadow-soft" />
          </div>
          <p className="font-semibold text-stone-900 text-sm">{currentUser?.display_name}</p>
          <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
            <MapPin size={11} />
            {currentUser?.location?.city}, {currentUser?.location?.state}
          </p>
          <div className={`mt-3 pt-3 border-t border-stone-100 grid text-center text-xs gap-1 ${currentUser?.kudos_count > 0 ? "grid-cols-3" : "grid-cols-2"}`}>
            <div>
              <p className="font-bold text-stone-900">{currentUser?.kids?.length || 0}</p>
              <p className="text-stone-400">kids</p>
            </div>
            <div>
              <p className="font-bold text-stone-900">{currentUser?.kudos_count || 0}</p>
              <p className="text-stone-400">kudos</p>
            </div>
            {currentUser?.kudos_count > 0 && (
              <div>
                <p className="font-bold text-amber-500">{"★".repeat(Math.round(currentUser?.trust_score || 0))}</p>
                <p className="text-stone-400">{(currentUser?.trust_score || 0).toFixed(1)} avg</p>
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-2">
        <SideLink icon={<Home size={18} />} label="Feed" active={isActive("/feed")} onClick={() => navigate("/feed")} />
        <SideLink icon={<Bell size={18} />} label="Notifications" active={isActive("/notifications")} onClick={() => navigate("/notifications")} />
        <SideLink icon={<Users size={18} />} label="My Profile" active={isActive("/profile")} onClick={() => navigate("/profile")} />
        <hr className="my-1 border-stone-100" />
        <SideLink icon={<LogOut size={18} />} label="Logout" onClick={handleLogout} danger />
      </Card>
    </aside>
  );
}

function SideLink({ icon, label, active, onClick, danger }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
        danger
          ? "text-red-500 hover:bg-red-50"
          : active
          ? "text-accent-700 bg-accent-50"
          : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
      }`}
    >
      {icon} {label}
    </button>
  );
}
