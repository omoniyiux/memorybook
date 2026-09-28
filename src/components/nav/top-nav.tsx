"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronDown, Menu, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Avatar } from "@/components/media/avatar";
import { babyAvatarUrl } from "@/lib/media/urls";

export type NavBaby = { id: string; name: string; hasAvatar: boolean };

/**
 * Quiet chrome. The wordmark, where you are, and a way back to your account —
 * nothing that competes with a photograph.
 */
export function TopNav({
  baby,
  siblings,
  userName,
  canContribute,
}: {
  baby: NavBaby;
  siblings: NavBaby[];
  userName: string;
  canContribute: boolean;
}) {
  const pathname = usePathname();
  const base = `/baby/${baby.id}`;

  const links = [
    { href: base, label: "Home" },
    { href: `${base}/timeline`, label: "Timeline" },
    { href: `${base}/gallery`, label: "Gallery" },
    { href: `${base}/milestones`, label: "Milestones" },
    { href: `${base}/letters`, label: "Letters" },
    { href: `${base}/people`, label: "People" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
        <Link href="/home" className="font-display text-lg tracking-tight">
          Memorybook
        </Link>

        <nav aria-label="Sections" className="hidden flex-1 items-center gap-1 md:flex">
          {links.map((link) => {
            const active = link.href === base ? pathname === base : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-[var(--radius-button)] px-3 py-2 text-sm transition-colors duration-200 hover:bg-shade/60",
                  active ? "bg-shade text-ink" : "text-muted hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3 md:ml-0">
          {/* Narrow window, cursor pointing: the sections live in here rather
              than in a tab bar pinned to the bottom of a desktop browser. */}
          <SectionMenu
            baby={baby}
            links={links}
            pathname={pathname}
            canContribute={canContribute}
            className="only-cursor md:hidden"
          />
          {siblings.length > 1 && <BabySwitcher current={baby} babies={siblings} />}
          <Link
            href="/settings"
            className="rounded-full transition-transform duration-200 ease-[var(--ease-pop)] hover:scale-110"
            aria-label={`Account and settings for ${userName}`}
          >
            <Avatar name={userName} size={32} />
          </Link>
        </div>
      </div>
    </header>
  );
}

/**
 * Everything the wide layout shows across the top bar, in a menu.
 *
 * It exists for one case the product had no answer for: a browser window
 * narrow enough to hide the section links, being used with a mouse. Before
 * this, that window got the phone's bottom tab bar, which is a handheld
 * pattern and lands in the same corner the browser uses for link previews.
 */
function SectionMenu({
  baby,
  links,
  pathname,
  canContribute,
  className,
}: {
  baby: NavBaby;
  links: { href: string; label: string }[];
  pathname: string;
  canContribute: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const base = `/baby/${baby.id}`;

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const extras = [
    { href: `${base}/removed`, label: "Recently removed" },
    { href: "/settings", label: "Settings" },
  ];

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-button)] border border-line bg-surface press hover:border-line-strong"
      >
        {open ? (
          <X size={17} strokeWidth={1.8} aria-hidden="true" />
        ) : (
          <Menu size={17} strokeWidth={1.8} aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Sections"
          className="absolute right-0 top-full z-40 mt-2 w-56 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-[var(--shadow-card)] animate-fade"
        >
          {canContribute && (
            <>
              <Link
                href={`${base}/new`}
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-[var(--radius-sm)] bg-ink px-2.5 py-2 text-sm text-paper transition-opacity hover:opacity-90"
              >
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                Add a memory
              </Link>
              <div className="my-1.5 border-t border-line" />
            </>
          )}

          {links.map((link) => {
            const active = link.href === base ? pathname === base : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-[var(--radius-sm)] px-2.5 py-2 text-sm transition-colors",
                  active ? "bg-shade text-ink" : "text-muted hover:bg-shade hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            );
          })}

          <div className="my-1.5 border-t border-line" />

          {extras.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-[var(--radius-sm)] px-2.5 py-2 text-sm text-muted transition-colors hover:bg-shade hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Switching between children.
 *
 * This was a CSS hover menu wearing a menu role: no way to open it from a
 * keyboard, no way to close it with Escape, and on a touch screen — where
 * hover does not exist — barely a way to open it at all. It is a real menu
 * now.
 */
function BabySwitcher({ current, babies }: { current: NavBaby; babies: NavBaby[] }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 text-sm press hover:border-line-strong"
      >
        <Avatar name={current.name} src={current.hasAvatar ? babyAvatarUrl(current.id) : null} size={24} />
        <span className="max-w-24 truncate">{current.name}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          aria-hidden="true"
          className={cn("text-muted transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Switch child"
          className="absolute right-0 top-full z-40 mt-2 w-52 rounded-[var(--radius-md)] border border-line bg-surface p-1.5 shadow-[var(--shadow-card)] animate-fade"
        >
          {babies.map((sibling) => {
            const active = sibling.id === current.id;
            return (
              <Link
                key={sibling.id}
                href={`/baby/${sibling.id}`}
                role="menuitem"
                onClick={() => setOpen(false)}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-2 text-sm transition-colors",
                  active ? "bg-shade" : "hover:bg-shade",
                )}
              >
                <Avatar name={sibling.name} src={sibling.hasAvatar ? babyAvatarUrl(sibling.id) : null} size={24} />
                <span className="flex-1 truncate">{sibling.name}</span>
                {active && <Check size={14} strokeWidth={2.2} aria-hidden="true" className="text-muted" />}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
