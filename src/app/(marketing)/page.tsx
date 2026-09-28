import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { ButtonLink } from "@/components/ui/button";
import { Sticker } from "@/components/ui/sticker";
import { Reveal } from "@/components/motion/reveal";
import type { StickerName } from "@/lib/stickers";

export const metadata: Metadata = {
  // `absolute` opts out of the "%s · Memorybook" template in the root layout,
  // which was making the tab read "Memorybook … · Memorybook".
  title: { absolute: "Memorybook: your story begins here" },
  description: "A private place to capture the little moments, big milestones, and everything in between.",
};

/**
 * Nobody should have to wonder what this website does. The first screen says
 * what it is, shows the shape of a childhood laid out in order, and offers
 * one way in.
 */
export default async function LandingPage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-dvh bg-paper">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
        <span className="font-display text-xl tracking-tight">Memorybook</span>
        <nav className="flex items-center gap-2">
          {user ? (
            <ButtonLink href="/home" size="sm">
              Open your archive
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="px-3 py-2 text-sm text-muted transition-colors hover:text-ink">
                Sign in
              </Link>
              <ButtonLink href="/signup" size="sm">
                Start
              </ButtonLink>
            </>
          )}
        </nav>
      </header>

      <main id="content">
      {/* Hero -------------------------------------------------------------- */}
      <section className="relative mx-auto max-w-3xl px-6 pb-8 pt-16 text-center sm:pt-28">
        {/* Scattered, tilted, and hidden on small screens — the words come
            first, and a phone has no room for confetti. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block">
          <span className="absolute left-[4%] top-10 animate-float [--tilt:-14deg] [animation-delay:0ms]">
            <Sticker name="star" size={44} />
          </span>
          <span className="absolute right-[6%] top-6 animate-float [--tilt:10deg] [animation-delay:900ms]">
            <Sticker name="rainbow" size={56} />
          </span>
          <span className="absolute bottom-6 left-[10%] animate-float [--tilt:8deg] [animation-delay:1800ms]">
            <Sticker name="balloon" size={50} />
          </span>
          <span className="absolute bottom-2 right-[9%] animate-float [--tilt:-9deg] [animation-delay:2700ms]">
            <Sticker name="teddy" size={52} />
          </span>
        </div>

        <h1 className="display-xl text-balance animate-rise">Your story begins here.</h1>
        <p
          className="mx-auto mt-7 max-w-md text-balance text-lg leading-relaxed text-muted stagger-in"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          A private place to keep the little moments, the big milestones, and everything in between, for the person
          who won&rsquo;t remember any of it.
        </p>
        <div
          className="mt-10 flex flex-col items-center gap-4 stagger-in sm:flex-row sm:justify-center"
          style={{ "--i": 4 } as React.CSSProperties}
        >
          <ButtonLink href="/signup" size="lg">
            Start your archive
          </ButtonLink>
          <Link href="#how" className="text-sm text-muted underline underline-offset-4 transition-colors hover:text-ink">
            See how it works
          </Link>
        </div>
      </section>

      {/* A childhood, in order --------------------------------------------- */}
      <section aria-label="A timeline" className="mx-auto max-w-lg px-6 py-20">
        <ol className="relative ml-8 flex flex-col gap-10 border-l border-line pl-8">
          {(
            [
              { marker: "DAY 1", text: "The day you came into our world.", sticker: "first-night-home" },
              { marker: "WEEK 2", text: "Grandma came from Ibadan to meet you.", sticker: "heart" },
              { marker: "MONTH 2", text: "You finally smiled at Mum.", sticker: "first-smile" },
              { marker: "MONTH 6", text: "Today was difficult. You slept on my chest.", sticker: "mood-difficult" },
              { marker: "YEAR 1", text: "Your first birthday. You ate the candle.", sticker: "first-birthday" },
              { marker: "YEAR 5", text: "Your first day of school.", sticker: "first-day-of-school" },
            ] as { marker: string; text: string; sticker: StickerName }[]
          ).map((entry, index) => (
            <Reveal key={entry.marker} as="li" delay={index * 90} className="group relative">
              <span className="absolute -left-[3.4rem] top-0 flex h-9 w-9 items-center justify-center rounded-full bg-surface ring-4 ring-paper transition-transform duration-300 ease-[var(--ease-pop)] group-hover:scale-125 group-hover:-rotate-12">
                <Sticker name={entry.sticker} size={26} />
              </span>
              <p className="marker">{entry.marker}</p>
              <p className={index === 3 ? "mt-1.5 text-[1.0625rem] text-muted" : "mt-1.5 text-[1.0625rem]"}>
                {entry.text}
              </p>
            </Reveal>
          ))}
        </ol>
        <p className="caption mt-10 pl-8">And on, for as long as you keep writing.</p>
      </section>

      {/* How ---------------------------------------------------------------- */}
      <section id="how" className="border-y border-line bg-surface/60">
        <div className="mx-auto grid max-w-4xl gap-12 px-6 py-20 sm:grid-cols-3">
          {(
            [
              { title: "Capture", body: "A photo and a sentence. Under a minute, usually one-handed.", sticker: "camera" },
              { title: "Keep", body: "It lands in their timeline, at the right age, with the right people in it.", sticker: "footprint" },
              { title: "Remember", body: "Years later, it's all still in order, and it's still yours.", sticker: "gift" },
            ] as { title: string; body: string; sticker: StickerName }[]
          ).map((step, index) => (
            <Reveal key={step.title} delay={index * 120}>
              <Sticker name={step.sticker} size={48} className="mb-4" />
              <h2 className="display-sm">{step.title}</h2>
              <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-muted">{step.body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* What it holds ------------------------------------------------------ */}
      <section className="mx-auto max-w-4xl px-6 py-24">
        <div className="grid gap-16 sm:grid-cols-2">
          <Feature
            delay={0}
            title="Letters to your future self"
            body="Write to them now, for them to read later. Seal one until their eighteenth birthday and nobody can open it early. Not even you, by accident."
          />
          <Feature
            delay={90}
            title="Not only the good days"
            body="A childhood isn't just firsts. The difficult nights, the funny accidents and the completely ordinary Tuesdays belong here too."
          />
          <Feature
            delay={180}
            title="Private by design"
            body="No feed, no followers, no public profiles, nothing indexed by search engines. Only the people you invite, and photos served only after we've checked it's you."
          />
          <Feature
            delay={270}
            title="Yours to take"
            body="Your family's memories aren't ours to hold hostage. Originals stay original, and the whole archive is exportable."
          />
        </div>
      </section>

      {/* Close -------------------------------------------------------------- */}
      <section className="border-t border-line px-6 py-24 text-center">
        <div aria-hidden="true" className="mb-8 flex items-center justify-center gap-3">
          <span className="animate-float [--tilt:-10deg]">
            <Sticker name="sun" size={34} />
          </span>
          <span className="animate-float [animation-delay:600ms]">
            <Sticker name="heart" size={40} />
          </span>
          <span className="animate-float [--tilt:10deg] [animation-delay:1200ms]">
            <Sticker name="moon" size={34} />
          </span>
        </div>
        <p className="display-lg mx-auto max-w-lg text-balance">
          The moments you&rsquo;ll wish you could remember forever.
        </p>
        <div className="mt-10">
          <ButtonLink href="/signup" size="lg">
            Start your archive
          </ButtonLink>
        </div>
      </section>

      </main>

      <footer className="border-t border-line px-6 py-10 text-center">
        <p className="caption">Memorybook. A place to remember how it all began.</p>
      </footer>
    </div>
  );
}

function Feature({ title, body, delay }: { title: string; body: string; delay: number }) {
  return (
    <Reveal delay={delay}>
      <h2 className="display-sm text-balance">{title}</h2>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted">{body}</p>
    </Reveal>
  );
}
