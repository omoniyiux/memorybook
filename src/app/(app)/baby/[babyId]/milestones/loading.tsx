export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col items-center gap-3">
        <div className="h-11 w-44 shimmer rounded-[var(--radius-sm)] bg-shade" />
        <div className="h-4 w-60 shimmer rounded-full bg-shade" />
      </div>

      <div className="mt-14 flex flex-col gap-6">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="h-12 w-12 shrink-0 shimmer rounded-full bg-shade" />
            <div className="flex-1">
              <div className="h-4 w-40 shimmer rounded-full bg-shade" />
              <div className="mt-2 h-3 w-24 shimmer rounded-full bg-shade" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
