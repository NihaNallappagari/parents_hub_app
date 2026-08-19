const COLORS = {
  red: "bg-red-100 text-red-700 border border-red-200",
  amber: "bg-amber-100 text-amber-700 border border-amber-200",
  blue: "bg-blue-100 text-blue-700 border border-blue-200",
  green: "bg-emerald-100 text-emerald-700 border border-emerald-200",
  stone: "bg-stone-100 text-stone-600 border border-stone-200",
  accent: "bg-accent-50 text-accent-700",
};

export default function Badge({ color = "stone", icon, className = "", children }) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${COLORS[color]} ${className}`}
    >
      {icon} {children}
    </span>
  );
}
