function SkeletonCard() {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 animate-pulse">
      <div className="flex gap-2">
        <div className="h-5 w-20 bg-slate-200 rounded-full" />
        <div className="h-5 w-16 bg-slate-200 rounded-full" />
      </div>
      <div className="h-5 w-3/4 bg-slate-200 rounded" />
      <div className="h-4 w-1/2 bg-slate-200 rounded" />
      <div className="h-4 w-2/3 bg-slate-200 rounded" />
      <div className="flex justify-between items-center pt-1">
        <div className="h-4 w-28 bg-slate-200 rounded" />
        <div className="h-8 w-24 bg-slate-200 rounded-lg" />
      </div>
    </div>
  );
}

export default function ContestsLoading() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Header skeleton */}
      <div className="animate-pulse space-y-3">
        <div className="h-8 w-48 bg-slate-200 rounded" />
        <div className="h-4 w-72 bg-slate-200 rounded" />
      </div>
      {/* Search bar skeleton */}
      <div className="h-10 bg-slate-200 rounded-xl animate-pulse" />
      {/* Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  );
}
