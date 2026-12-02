import type { MetadataRoute } from "next";

/**
 * What makes this installable.
 *
 * The core loop is "open the app one-handed while holding the baby", and
 * until now that meant a browser tab with a URL bar eating the thumb zone.
 * Added to a home screen it opens standalone, in the app's own paper colour,
 * on the child's home rather than the landing page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Memorybook",
    short_name: "Memorybook",
    description: "A private place to keep your child's story, from the very beginning.",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf9f6",
    theme_color: "#faf9f6",
    categories: ["lifestyle", "photo"],
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
