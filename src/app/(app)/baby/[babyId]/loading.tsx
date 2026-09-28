/** Skeletons in the shape of the page, rather than a spinner over nothing. */
export default function Loading() {
  return (
    <div className="mx-auto max-w-4xl px-6" aria-busy="true" aria-label="Loading">
      <div className="flex flex-col items-center pb-12 pt-12 sm:pt-16">
        <div className="h-28 w-28 shimmer rounded-full bg-shade" />
        <div className="mt-6 h-10 w-48 shimmer rounded-[var(--radius-sm)] bg-shade" />
        <div className="mt-4 h-4 w-36 shimmer rounded-full bg-shade" />
      </div>

      <div className="border-y border-line py-10">
        <div className="grid grid-cols-2 gap-y-8 sm:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="flex flex-col items-center gap-2">
              <div className="h-9 w-16 shimmer rounded-[var(--radius-sm)] bg-shade" />
              <div className="h-3 w-14 shimmer rounded-full bg-shade" />
            </div>
          ))}
        </div>
      </div>

      <div className="py-14">
        <div className="aspect-[4/3] w-full shimmer rounded-[var(--radius-md)] bg-shade" />
      </div>
    </div>
  );
}
