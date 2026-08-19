import NearbyStatsCard from "../components/stats/NearbyStatsCard";
import Card from "../ui/Card";

export default function RightSidebar() {
  return (
    <aside className="hidden lg:flex flex-col gap-4 sticky top-20">
      <NearbyStatsCard />

      <Card className="p-4">
        <h3 className="font-display font-semibold text-stone-800 text-sm mb-2">About ParentsHub</h3>
        <p className="text-xs text-stone-500 leading-relaxed">
          A hyperlocal parent help network — connect with families in your neighborhood for real-time help and support.
        </p>
        <div className="mt-3 flex flex-wrap gap-1">
          {["#parenting", "#community", "#help", "#local"].map((t) => (
            <span key={t} className="text-xs text-accent-700 bg-accent-50 px-2 py-0.5 rounded-full">
              {t}
            </span>
          ))}
        </div>
      </Card>

      <p className="text-xs text-stone-400 px-1 leading-relaxed">© 2026 ParentsHub · Powered by PostGIS</p>
    </aside>
  );
}
