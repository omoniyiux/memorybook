export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col items-center gap-3">
        <div className="h-11 w-56 shimmer rounded-[var(--radius-sm)] bg-shade" />
        <div className="h-4 w-64 shimmer rounded-full bg-shade" />
      </div>

      <div className="mt-14 flex flex-col">
        {[0, 1, 2].map((index) => (
          <div key={index} className="border-b border-line py-7 last:border-b-0">
            <div className="h-3 w-32 shimmer rounded-full bg-shade" />
            <div className="mt-3 h-6 w-2/3 shimmer rounded-[var(--radius-sm)] bg-shade" />
            <div className="mt-3 h-4 w-full shimmer rounded-full bg-shade" />
          </div>
        ))}
      </div>
    </div>
  );
}
