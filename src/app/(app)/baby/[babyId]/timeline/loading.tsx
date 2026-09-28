export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-16" aria-busy="true" aria-label="Loading">
      <div className="mb-14 flex flex-col items-center gap-3">
        <div className="h-11 w-60 shimmer rounded-[var(--radius-sm)] bg-shade" />
        <div className="h-4 w-72 shimmer rounded-full bg-shade" />
      </div>

      {[0, 1, 2].map((index) => (
        <div key={index} className="border-b border-line pb-12 [&:not(:first-child)]:pt-12">
          <div className="h-3 w-24 shimmer rounded-full bg-shade" />
          <div className="mt-4 aspect-[4/3] w-full shimmer rounded-[var(--radius-md)] bg-shade" />
          <div className="mt-4 h-4 w-full shimmer rounded-full bg-shade" />
          <div className="mt-2 h-4 w-2/3 shimmer rounded-full bg-shade" />
        </div>
      ))}
    </div>
  );
}
