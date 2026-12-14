export default function TestSectionLoading() {
  return (
    <div
      className="mx-auto max-w-6xl px-4 py-10 sm:px-6"
      role="status"
      aria-label="Loading page"
    >
      {/* Slim sliding top progress bar */}
      <div className="fixed left-0 top-0 z-50 h-1 w-full overflow-hidden bg-emerald-100 dark:bg-emerald-950">
        <div className="animate-unipyq-progress h-full w-1/3 rounded-full bg-emerald-600" />
      </div>

      {/* Smooth skeleton */}
      <div className="animate-pulse space-y-6">
        <div className="h-4 w-44 rounded bg-neutral-200 dark:bg-neutral-800" />
        <div className="space-y-2">
          <div className="h-8 w-72 max-w-full rounded-lg bg-neutral-200 dark:bg-neutral-800" />
          <div className="h-4 w-96 max-w-full rounded bg-neutral-100 dark:bg-neutral-800/60" />
        </div>
        <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 rounded-2xl border border-neutral-200 bg-neutral-50/80 p-5 dark:border-neutral-800 dark:bg-neutral-900/70"
            >
              <div className="h-4 w-16 rounded bg-neutral-200 dark:bg-neutral-800" />
              <div className="mt-4 h-5 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
              <div className="mt-3 h-3 w-1/2 rounded bg-neutral-100 dark:bg-neutral-800/60" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
