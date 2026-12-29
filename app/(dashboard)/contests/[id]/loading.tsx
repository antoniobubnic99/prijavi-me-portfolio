export default function ContestDetailLoading() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 animate-pulse">
      {/* Back link */}
      <div className="h-4 w-32 bg-slate-200 rounded" />
      {/* Header card */}
      <div className="bg-blue-100 rounded-2xl p-7 space-y-3">
        <div className="flex gap-2">
          <div className="h-6 w-24 bg-blue-200 rounded-full" />
          <div className="h-6 w-20 bg-blue-200 rounded-full" />
        </div>
        <div className="h-7 w-3/4 bg-blue-200 rounded" />
        <div className="h-4 w-1/2 bg-blue-200 rounded" />
        <div className="h-4 w-2/3 bg-blue-200 rounded" />
      </div>
      {/* Key data */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="h-4 w-32 bg-slate-200 rounded" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-4 py-2 border-b border-slate-100">
            <div className="h-4 w-32 bg-slate-200 rounded shrink-0" />
            <div className="h-4 bg-slate-200 rounded w-full" />
          </div>
        ))}
      </div>
      {/* CTA */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 space-y-4 text-center">
        <div className="h-5 w-48 bg-slate-200 rounded mx-auto" />
        <div className="h-4 w-64 bg-slate-200 rounded mx-auto" />
        <div className="h-12 w-48 bg-slate-200 rounded-xl mx-auto" />
      </div>
    </div>
  );
}
