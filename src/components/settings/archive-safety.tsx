import Link from "next/link";
import { Download } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

/**
 * What the archive holds, where it is, and how to take it with you.
 *
 * A family should never have to trust this app's word that their photographs
 * are safe. This panel says how many files there are, how much they weigh,
 * where the bytes actually live, and gives them a copy of everything in a
 * format that will still open in twenty years.
 */
export function ArchiveSafety({
  driver,
  fileCount,
  totalBytes,
  removedCount,
  babies,
  className,
}: {
  driver: "local" | "s3" | "blob";
  fileCount: number;
  totalBytes: number;
  removedCount: number;
  babies: { id: string; name: string }[];
  className?: string;
}) {
  return (
    <section className={cn(className)}>
      <h2 className="marker">Your memories</h2>

      <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-muted">
        Everything here belongs to your family, not to Memorybook. Nothing is deleted on a timer: a memory or a
        photo you remove waits in <span className="text-ink">Recently removed</span> until somebody deliberately
        destroys it.
      </p>

      <dl className="mt-7 grid grid-cols-2 gap-y-6 sm:grid-cols-3">
        <Fact label="files kept" value={fileCount.toLocaleString()} />
        <Fact label="of photos and video" value={formatBytes(totalBytes)} />
        <Fact
          label={removedCount === 1 ? "file removed, still kept" : "files removed, still kept"}
          value={removedCount.toLocaleString()}
        />
      </dl>

      {babies.length > 0 && (
        <div className="mt-8">
          <h3 className="text-sm font-medium">Take a copy</h3>
          <p className="caption mt-1.5 max-w-md">
            A folder of the originals, by year, with the stories beside them as plain text. Nothing in it needs
            Memorybook to open. Keep one somewhere that isn&rsquo;t a phone.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {babies.map((baby) => (
              <a
                key={baby.id}
                href={`/api/babies/${baby.id}/export`}
                className={buttonClass("secondary", "sm")}
                download
              >
                <Download size={15} strokeWidth={1.8} aria-hidden="true" />
                Download {baby.name}&rsquo;s archive
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        <h3 className="text-sm font-medium">Where the files are</h3>
        {driver !== "local" ? (
          <p className="caption mt-1.5 max-w-md">
            In a private object store, kept separately from this app and from the database. Nothing in it has a
            public address. Every photo is fetched only after the server has checked who&rsquo;s asking.
          </p>
        ) : (
          <p className="mt-1.5 max-w-md rounded-[var(--radius-button)] bg-honey-soft px-3.5 py-3 text-[0.8125rem] leading-relaxed">
            These files are on this machine&rsquo;s own disk. That is fine while you&rsquo;re building, and not fine
            for the only copy of a childhood: a host that rebuilds its filesystem takes them with it. Point{" "}
            <code className="font-mono text-[0.75rem]">STORAGE_DRIVER</code> at an object store before this
            matters, and run <code className="font-mono text-[0.75rem]">npm run media:verify</code> to check every
            file is where the archive thinks it is.
          </p>
        )}
      </div>

      {babies.length > 0 && (
        <p className="caption mt-8">
          <Link
            href={`/baby/${babies[0]!.id}/removed`}
            className="underline underline-offset-4 hover:text-ink"
          >
            See everything that was removed
          </Link>
        </p>
      )}
    </section>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dd className="display-sm">{value}</dd>
      <dt className="caption mt-0.5">{label}</dt>
    </div>
  );
}

function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(0)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  return `${(value / 1024 ** 3).toFixed(2)} GB`;
}
