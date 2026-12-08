// client/src/components/ui/LoadingStates.jsx

export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-600" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}

export function StudySetSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <div className="h-5 w-24 rounded-full bg-slate-200" />
          <div className="h-5 w-3/4 rounded bg-slate-200" />
          <div className="h-4 w-full rounded bg-slate-100" />
          <div className="h-4 w-5/6 rounded bg-slate-100" />
          <div className="pt-2 flex gap-2">
            <div className="h-11 w-20 rounded-lg bg-slate-200" />
            <div className="h-11 w-20 rounded-lg bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}