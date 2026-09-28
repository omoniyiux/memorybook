export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-32 shimmer rounded-full bg-shade" />
      <div className="mt-10 h-11 w-40 shimmer rounded-[var(--radius-sm)] bg-shade" />

      {[0, 1].map((section) => (
        <div key={section} className="mt-14 border-t border-line pt-8">
          <div className="h-3 w-28 shimmer rounded-full bg-shade" />
          <div className="mt-5 flex items-center gap-4">
            <div className="h-13 w-13 shrink-0 shimmer rounded-full bg-shade" />
            <div className="flex-1">
              <div className="h-4 w-40 shimmer rounded-full bg-shade" />
              <div className="mt-2 h-3 w-52 shimmer rounded-full bg-shade" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
