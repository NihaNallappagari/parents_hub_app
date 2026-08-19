import { Outlet } from "react-router-dom";
import TopNav from "./TopNav";
import LeftSidebar from "./LeftSidebar";
import RightSidebar from "./RightSidebar";

export default function AppShell() {
  return (
    <div className="min-h-screen bg-surface-subtle">
      <TopNav />
      <div className="pt-16 max-w-6xl mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_280px] gap-5 py-5 items-start">
          <LeftSidebar />
          <div className="min-w-0">
            <Outlet />
          </div>
          <RightSidebar />
        </div>
      </div>
    </div>
  );
}
