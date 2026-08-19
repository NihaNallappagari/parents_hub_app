import { useState } from "react";
import Card from "../../ui/Card";
import { useAuth } from "../../context/AuthContext";
import { useGeo } from "../../context/GeoContext";
import { usePolling } from "../../hooks/usePolling";
import { getStats } from "../../api/stats";

const DEFAULT_RADIUS = 20;

export default function NearbyStatsCard() {
  const { token } = useAuth();
  const { coords } = useGeo();
  const [stats, setStats] = useState(null);

  usePolling(
    () => {
      getStats(token, DEFAULT_RADIUS, coords)
        .then(setStats)
        .catch(() => {});
    },
    20000,
    [token, coords?.lat, coords?.lng]
  );

  return (
    <Card className="p-4">
      <h3 className="font-display font-semibold text-stone-800 text-sm mb-3">Nearby Community</h3>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between items-center">
          <span className="text-stone-500">Parents nearby</span>
          <span className="font-semibold text-stone-800">{stats?.parents_nearby ?? "—"}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-stone-500">Open requests</span>
          <span className="font-semibold text-stone-800">{stats?.open_posts ?? "—"}</span>
        </div>
      </div>
      <p className="text-xs text-stone-400 mt-3">Within {DEFAULT_RADIUS} miles of you</p>
    </Card>
  );
}
