export default function Loading() {
  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-8 sm:pt-12" aria-busy="true" aria-label="Loading">
      <div className="h-4 w-36 shimmer rounded-full bg-shade" />

      <div className="mt-10">
        <div className="h-3 w-20 shimmer rounded-full bg-shade" />
        <div className="mt-3 h-4 w-40 shimmer rounded-full bg-shade" />
        <div className="mt-5 h-9 w-3/4 shimmer rounded-[var(--radius-sm)] bg-shade" />
      </div>

      <div className="mt-10 aspect-[4/3] w-full shimmer rounded-[var(--radius-md)] bg-shade" />

      <div className="mt-10 flex flex-col gap-3">
        <div className="h-5 w-full shimmer rounded-full bg-shade" />
        <div className="h-5 w-full shimmer rounded-full bg-shade" />
        <div className="h-5 w-2/3 shimmer rounded-full bg-shade" />
      </div>
    </div>
  );
}
