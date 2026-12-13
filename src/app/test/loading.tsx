export default function TestSectionLoading() {
  return (
    <div
      className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
      role="status"
      aria-label="Loading page"
    >
      {/* Slim top progress bar */}
      <div className="fixed left-0 top-0 z-50 h-0.5 w-full overflow-hidden bg-neutral-100">
        <div className="h-full w-1/3 animate-pulse bg-emerald-600" />
      </div>

      {/* Lightweight page skeleton */}
      <div className="animate-pulse space-y-6">
        <div className="h-4 w-40 rounded bg-neutral-200" />
        <div className="space-y-2">
          <div className="h-8 w-72 max-w-full rounded-lg bg-neutral-200" />
          <div className="h-4 w-96 max-w-full rounded bg-neutral-100" />
        </div>
        <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-32 rounded-2xl border border-neutral-200 bg-neutral-50" />
          <div className="h-32 rounded-2xl border border-neutral-200 bg-neutral-50" />
          <div className="h-32 rounded-2xl border border-neutral-200 bg-neutral-50" />
        </div>
      </div>
    </div>
  );
}
