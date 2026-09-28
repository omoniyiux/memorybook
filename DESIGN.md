# Design

Memorybook should feel like a beautiful book that happens to be digital.

The test for any decision here is simple: does it help a photograph, a
sentence, or a person come through? If a component draws attention to itself,
it is wrong, however nice it looks on its own.

---

## What it is not

A generic SaaS dashboard. Google Drive. A social network. A baby tracker with
charts. An admin panel. If a screen starts to feel like one of those, the fix
is almost always to remove something.

There are no likes, no comments, no followers, no badges, no streaks, and no
public anything.

---

## Tokens

Everything visual is defined once, in `src/app/globals.css`, under `@theme`.
No component should invent a colour, radius, shadow or type size.

### Colour

Paper, ink, and photographs. One warm off-white, two weights of ink, a
hairline border, and five muted accents.

| Token | Value | Used for |
| --- | --- | --- |
| `--color-paper` | `#FAF9F6` | The page |
| `--color-surface` | `#FFFFFF` | Inputs, raised panels |
| `--color-ink` | `#181716` | Primary text, primary button |
| `--color-muted` | `#6F6A64` | Secondary text, captions, inactive nav |
| `--color-line` | `#E7E2DC` | Hairline borders |
| `--color-line-strong` | `#D8D2CA` | Hover borders, empty milestone rings |
| `--color-shade` | `#F2EFE9` | Fills, skeletons, active nav |

Accents — `peach` `#DFAF8F`, `sage` `#A8B5A0`, `sky` `#A9BBC8`,
`honey` `#E8D39A`, `blush` `#D8A8AE` — plus a `-soft` wash of each for tinted
labels.

**Accents carry meaning, never decoration.** A mood pill, a milestone marker, a
gentle error. Two accents on one screen is usually one too many. Nothing is
ever coloured to be colourful.

### Night

The same room with the lights off, not a different product. This app gets
opened at three in the morning, one-handed, beside a sleeping baby — a screen
of warm white at that hour is the wrong thing to hand somebody.

Every token is redefined under `prefers-color-scheme: dark`, and nothing else
changes: paper becomes a dark warm grey rather than black, ink a soft
off-white rather than pure white, and each accent loses a little saturation so
a mood pill doesn't glow. The shimmer over a skeleton becomes a faint light
sweep instead of a white flash.

**Photographs are never touched.** They are the point, and they are lit by
whatever light was in the room when they were taken.

### Type

Two families, doing two different jobs, never mixed inside one sentence.

- **Instrument Serif** (`--font-display`) — the storytelling voice. Names,
  headlines, the line of a memory that leads a page, `2026`.
- **Inter** (`--font-body`) — the interface voice. Dates, labels, buttons,
  body copy, captions.

Utilities, all responsive via `clamp()`:

| Utility | Role |
| --- | --- |
| `display-xl` | Landing hero only |
| `display-lg` | A child's name, a page title |
| `display-md` | Section headline, the year in a timeline |
| `display-sm` | A memory's title, a feature heading |
| `prose-memory` | Long-form storytelling; preserves the writer's line breaks |
| `marker` | `DAY 1`, `SEPTEMBER`, `WHO WAS THERE` — 12px, uppercase, tracked |
| `caption` | 13px, muted; the quiet details |

### Space

`4 8 12 16 24 32 48 64 96 128`. Prefer the larger one. Memories need room to
breathe; a timeline that feels cramped reads like a feed.

### Radius

`8px` small · `10px` buttons · `16px` cards and media · `24px` large surfaces.
Pills are for tags, filters and small controls only — not for everything.

### Shadow

Barely there. Paper does not float. `--shadow-card` is almost invisible and
that is the point.

### Motion

Two registers, and knowing which is which is the whole discipline.

**Calm** — `--ease-gentle`, for anything carrying content. Text and
photographs rise and fade: quick, small, done. A photograph never bounces.

**Playful** — `--ease-pop`, a slight overshoot, for stickers and for things
you tap. This is the part of the product a three-year-old is looking at.

Everything is switched off under `prefers-reduced-motion`, globally, in the
base layer.

---

## Animation and micro-interaction

Motion here is doing one of four jobs. Anything that isn't is decoration, and
decoration on a page of memories is noise.

**Orienting you.** Content rises as it arrives, staggered by 60ms per item
(`stagger-in`, with `--i` set inline). Headers land first, then the thing
under them. A timeline reveals each memory as you reach it (`<Reveal>`) and
then leaves it alone — re-animating on every scroll back up would be
exhausting to read.

**Confirming a tap.** The `press` utility scales to 0.96 on `:active`, so a
button gives way under a finger. It's on every button, nav tab, gallery tile
and sticker.

**Making the stickers alive.** They pop in with a slight overshoot and
stagger, wiggle when pointed at, and bob gently (`animate-float`) when one is
standing alone on an empty page. The `+` in the bottom bar rotates a quarter
turn on hover. Milestones still to come are desaturated and come back to full
colour when hovered — *not yet*, rather than *locked*.

**Showing progress honestly.** Upload bars ease out rather than jump.
Skeletons shimmer instead of blinking, so a slow connection looks like it's
working rather than broken. The counts on the home screen count up when
scrolled to — "127 memories" landing a digit at a time says *look how much of
this you've kept* in a way a static number doesn't.

Rules:

- **Nothing animates a photograph's content.** Images fade in from their own
  dominant colour and lift about 0.8% under the cursor. That's all.
- **Nothing animates twice.** Reveals disconnect their observer once fired.
- **Nothing blocks.** Every animation is `both`-filled and never gates
  interaction; if JavaScript never runs, content is visible.
- **Reduced motion is honoured everywhere** — including the counters, which
  simply render their final number, and the reveals, which start visible.

---

## Layout

| Context | Width |
| --- | --- |
| Reading — timeline, a memory, a letter, what was removed | `max-w-2xl` |
| Home | `max-w-4xl` |
| Gallery | `max-w-6xl` |

Gutters are 24px on a phone and never less.

Sections are separated by hairlines and whitespace, **not by boxing everything
in a card**. Cards are for media, not for paragraphs.

---

## Photography

Photographs are the visual hero, and the UI gets out of their way.

- A memory with **one** photo keeps that photo's own proportions. A portrait
  of a sleeping newborn is never cropped square to satisfy a grid.
- Several photos fall into a collage that stays calm at any width.
- The **gallery** is square tiles on purpose: scrolling past hundreds of
  pictures needs a steady rhythm. Full proportions return in the viewer.
- Every frame is filled with the photo's own dominant colour while it loads,
  so a loading gallery looks like a gallery rather than a grid of grey boxes.

---

## Stickers

The person this archive is really for can't read yet. A picture of a tooth
says *first tooth* to a three-year-old in a way the words never will — so
stickers are not ornament here, they are the second language the product
speaks.

**They are drawn, not licensed.** `scripts/build-stickers.ts` is the source of
the whole set: one file, one palette, one 64×64 canvas, so 36 stickers read as
a family rather than clip art. Flat shapes, no gradients, nothing so fine it
disappears at 28px. Run `npm run build:stickers` after editing it.

To use a bought set instead (Flaticon and the like), drop SVGs into
`public/stickers/` under the same names. Nothing in the app needs to change —
it only ever asks for a name. Check the licence first: most free sets require
attribution wherever they appear.

Where they earn their place:

| Where | What it does |
| --- | --- |
| **Milestones** | Each first wears its own. Achieved ones sit in a honey circle; the ones still to come are the same sticker, desaturated, in a dashed ring — *not yet*, never *overdue*. |
| **Moods** | Five illustrated faces in place of emoji, so the feeling of a memory reads at a glance and looks the same on every device. |
| **On a memory** | Parents pick up to six, and they sit under the story, slightly tilted — stuck on by hand, not laid out by a grid. |
| **Empty states** | One large sticker above the line, so an empty archive looks like a beginning. |
| **Landing** | Scattered around the hero, on the timeline preview, beside each step. Hidden below `md` — the words come first, and a phone has no room for confetti. |
| **Sections** | The row on the child's home and the phone's More screen — a star for milestones, an envelope for letters, a heart for people, a box for what was removed, a pencil for a memory still being written. |

Rules that keep them from taking over:

- A sticker is **decoration by default** and hidden from screen readers. A
  rainbow beside the word "rainbow" is noise. Where a sticker carries meaning
  on its own it gets its label (`decorative={false}`).
- **Never on top of a photograph.** Photographs are still the visual hero;
  stickers live in the margins, on the chrome, and in the empty spaces.
- **Six per memory, at most.** A page has to stay readable in eighteen years.
- The tilt is derived from the sticker's own name, so it is identical on the
  server and in the browser and never jitters between renders.

---

## Voice

Warm, human, plain. Never cheesy, never a pitch deck.

| Instead of | Write |
| --- | --- |
| No memories found | Your story hasn't started yet. |
| No media in gallery | Your first photos will live here. |
| 0 milestones completed | The firsts are waiting to happen. |
| POST /api/upload 500 | Something went wrong while uploading that memory. |
| Invalid credentials | That email and password don't match. |
| Memory created successfully | Kept. It's in Amara's timeline now. |
| Draft autosaved | Saved — you can come back to this. |
| Offline | You're offline. Anything you write is kept on this device and will save when you're back. |
| Item moved to trash | That memory was removed. It's still kept — nothing was deleted. |
| Delete permanently? | Destroy this memory and its files? This can't be undone. |
| Unlocks 2044-01-01 | in 17 years |

Empty states are a beginning, not an error. Errors say what happened and what
to do, never what broke internally.

---

## Accessibility

Not a pass at the end — part of each component.

- One focus treatment, defined once, visible on paper *and* on photographs.
- Real semantics: `<article>` for a memory, `<ol>` for a timeline,
  `<fieldset>`/`<legend>` for mood, `aria-current` on navigation.
- Colour never carries meaning alone — every mood pill has its label, every
  milestone has a tick as well as a tint.
- The lightbox closes on Escape, moves on arrow keys, and gives focus back to
  whatever opened it.
- Upload progress is announced with `aria-live`, not just drawn.
- All motion respects `prefers-reduced-motion`.
- A skip link to the content, first in the document.
- Every memory has a heading, including the common one that has no title —
  the day it happened becomes the name of the page rather than leaving the
  document headingless.
- ARIA describes what a control *is*: the gallery's filters are links that
  navigate, so they are links with `aria-current`, not tabs without panels.
- The child switcher is a real menu — it opens from a keyboard, closes on
  Escape and on a click outside, and reports `aria-expanded`. A CSS hover menu
  is not a menu on a touch screen.

---

## Components

Under `src/components/`:

```
ui/          button, field (label + input + error), pill, empty-state, sticker,
             offline-notice
media/       photo, avatar, media-collage, gallery, media-viewer,
             video-player, audio-player
memory/      memory-card, timeline, timeline-filters, year-rail, memory-media,
             memory-actions, quick-add, sticker-strip, unfinished-memory,
             undo-removal, restore-actions, draft-status, use-draft-autosave
motion/      reveal (scroll-in), counter (count-up)
upload/      dropzone, use-uploads, poster
forms/       submit-button, form-message, mood-selector, people-picker,
             sticker-picker, avatar-picker
nav/         top-nav, bottom-nav
settings/    family-access, account-security, archive-safety, leave-family
```

---

## Responsive

Mobile is not the small version — it is the main one. Parents upload from a
phone, one-handed, usually while holding the subject.

- The add button sits in the middle of the bottom bar, inside the thumb's arc,
  and is the only element there with any weight.
- The bar's last tab is **More**, not an account link. Milestones, letters and
  people live behind a navigation hidden below `md`; without a way in from the
  bar, three of six sections simply would not exist on the device this was
  designed for. That was a bug, not a gap.
- The save bar on the add-memory screen sticks above the navigation.
- Type scales by `clamp()`, so a phone gets its own proportions rather than a
  shrunken desktop.
- Nothing scrolls sideways at 390px. This is checked by the journey test.
