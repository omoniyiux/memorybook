"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Camera, Home, Images, MoreHorizontal, Plus } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * Parents add memories from a phone, one-handed, usually while holding the
 * subject. The add button sits in the middle of the thumb's arc and is the
 * only thing on this bar with weight.
 *
 * The last tab is "More" rather than an account link, because milestones,
 * letters and people live behind a navigation that is hidden below `md`;
 * without a way in from here, three of this product's six sections simply
 * don't exist on the device it was designed for.
 *
 * It appears only where the pointer is a finger. A narrow window on a laptop
 * gets the menu in the top bar instead: there is no thumb to reach for a tab
 * bar there, and it would sit exactly where the browser draws the address of
 * whatever link you are hovering.
 */
export function BottomNav({ babyId, canContribute }: { babyId: string; canContribute: boolean }) {
  const pathname = usePathname();
  const base = `/baby/${babyId}`;

  const items = [
    { href: base, label: "Home", icon: Home, exact: true },
    { href: `${base}/timeline`, label: "Timeline", icon: Camera, exact: false },
    { href: `${base}/gallery`, label: "Gallery", icon: Images, exact: false },
    { href: `${base}/more`, label: "More", icon: MoreHorizontal, exact: false },
  ];

  const [first, second, third, fourth] = items;

  return (
    <nav
      aria-label="Sections"
      className="only-touch fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch justify-around px-2">
        <Tab item={first!} pathname={pathname} />
        <Tab item={second!} pathname={pathname} />

        {canContribute ? (
          <Link
            href={`${base}/new`}
            className="flex w-16 items-center justify-center"
            aria-label="Add a memory"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-paper shadow-[var(--shadow-card)] transition-transform duration-200 ease-[var(--ease-pop)] hover:scale-110 hover:rotate-90 active:scale-90">
              <Plus size={22} strokeWidth={2} aria-hidden="true" />
            </span>
          </Link>
        ) : (
          <span className="w-16" />
        )}

        <Tab item={third!} pathname={pathname} />
        <Tab item={fourth!} pathname={pathname} />
      </div>
    </nav>
  );
}

function Tab({
  item,
  pathname,
}: {
  item: { href: string; label: string; icon: React.ElementType; exact: boolean };
  pathname: string;
}) {
  const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-1 pt-1 press",
        active ? "text-ink" : "text-muted",
      )}
    >
      <Icon
        size={20}
        strokeWidth={active ? 2 : 1.6}
        aria-hidden="true"
        className={cn("transition-transform duration-300 ease-[var(--ease-pop)]", active && "scale-110")}
      />
      <span className="text-[0.6875rem] font-medium">{item.label}</span>
    </Link>
  );
}
