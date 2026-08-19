export function SkeletonLine({ className = "" }) {
  return <div className={`animate-pulse bg-stone-200 rounded ${className}`} />;
}

export function SkeletonCard() {
  return (
    <div className="bg-white rounded-xl shadow-soft p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-11 h-11 rounded-full bg-stone-200 animate-pulse shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonLine className="h-3 w-1/3" />
          <SkeletonLine className="h-2.5 w-1/4" />
        </div>
      </div>
      <div className="space-y-2">
        <SkeletonLine className="h-3 w-full" />
        <SkeletonLine className="h-3 w-5/6" />
      </div>
    </div>
  );
}
