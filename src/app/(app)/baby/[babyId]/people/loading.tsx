export default function Loading() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12 sm:py-16" aria-busy="true" aria-label="Loading">
      <div className="flex justify-center">
        <div className="h-11 w-56 shimmer rounded-[var(--radius-sm)] bg-shade" />
      </div>

      <div className="mt-14 grid gap-x-6 gap-y-8 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-4">
            <div className="h-14 w-14 shrink-0 shimmer rounded-full bg-shade" />
            <div className="min-w-0 flex-1">
              <div className="h-4 w-32 shimmer rounded-full bg-shade" />
              <div className="mt-2 h-3 w-40 shimmer rounded-full bg-shade" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
