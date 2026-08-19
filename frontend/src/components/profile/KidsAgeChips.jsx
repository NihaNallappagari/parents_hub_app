export default function KidsAgeChips({ kids }) {
  if (!kids || kids.length === 0) return null;
  return (
    <div className="mt-4">
      <p className="text-xs text-stone-500 font-semibold uppercase tracking-wide mb-2">Kids</p>
      <div className="flex flex-wrap gap-2">
        {kids.map((k, i) => (
          <span key={i} className="px-3 py-1 bg-accent-50 text-accent-700 rounded-full text-sm font-medium">
            {k.age} yrs
          </span>
        ))}
      </div>
    </div>
  );
}
