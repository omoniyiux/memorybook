import type { Metadata, Viewport } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { OfflineNotice } from "@/components/ui/offline-notice";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Memorybook",
    template: "%s · Memorybook",
  },
  description: "A private place to keep your child's story, from the very beginning.",
  // A family archive has no business in a search index.
  robots: { index: false, follow: false, nocache: true },
  applicationName: "Memorybook",
  // Added to a home screen it opens standalone, without a URL bar sitting in
  // the thumb's way — this is a product used one-handed, holding a baby.
  appleWebApp: { capable: true, title: "Memorybook", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf9f6" },
    { media: "(prefers-color-scheme: dark)", color: "#14130f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      // Next asks for this when the page sets smooth scrolling itself, so
      // route changes don't animate the scroll position.
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${instrumentSerif.variable}`}
    >
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <a
          href="#content"
          className="sr-only rounded-[var(--radius-button)] bg-ink px-4 py-2 text-paper focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <OfflineNotice />
        {children}
      </body>
    </html>
  );
}
