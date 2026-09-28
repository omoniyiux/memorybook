export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-28 shimmer rounded-full bg-shade" />
      <div className="mt-10 h-11 w-64 shimmer rounded-[var(--radius-sm)] bg-shade" />
      <div className="mt-4 h-4 w-full shimmer rounded-full bg-shade" />

      <div className="mt-14 flex flex-col gap-5 border-t border-line pt-8">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex items-start gap-4">
            <div className="h-16 w-16 shrink-0 shimmer rounded-[var(--radius-sm)] bg-shade" />
            <div className="flex-1">
              <div className="h-4 w-2/3 shimmer rounded-full bg-shade" />
              <div className="mt-2 h-3 w-40 shimmer rounded-full bg-shade" />
              <div className="mt-3 h-9 w-28 shimmer rounded-[var(--radius-button)] bg-shade" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
