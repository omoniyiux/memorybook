export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16" aria-busy="true" aria-label="Loading">
      <div className="h-11 w-48 shimmer rounded-[var(--radius-sm)] bg-shade" />

      <div className="mt-8 flex gap-1.5">
        {[0, 1, 2].map((index) => (
          <div key={index} className="h-8 w-20 shimmer rounded-full bg-shade" />
        ))}
      </div>

      {/* A grid of squares rather than a spinner: a loading gallery should
          look like a gallery. */}
      <div className="mt-12 h-3 w-28 shimmer rounded-full bg-shade" />
      <div className="mt-4 grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 18 }, (_, index) => (
          <div key={index} className="aspect-square shimmer rounded-[var(--radius-sm)] bg-shade" />
        ))}
      </div>
    </div>
  );
}
