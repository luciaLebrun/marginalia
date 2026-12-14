import type { MetadataRoute } from "next";

/**
 * Installable (MRG-125): "log it right after finishing" starts from the home
 * screen rather than from a browser tab, and an installed app can be shared
 * to. The phone is where it gets installed, so the frame is the phone's night
 * ground (the same #0e0e10 as the layout's phone theme colour).
 *
 * No service worker: installing has not needed one in Chrome since 2023, and a
 * diary read from Postgres has nothing useful to show offline.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Marginalia",
    short_name: "Marginalia",
    description: "A reading diary. Log a book, rate it, review it.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#0e0e10",
    theme_color: "#0e0e10",
    categories: ["books"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // The art keeps its letter inside the maskable safe zone, so one file
      // serves both purposes; they are listed apart as the spec recommends.
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Log a book", short_name: "Log", url: "/search?log=1" },
      { name: "To read", url: "/to-read" },
    ],
    // Android only; Safari on iPhone has no share target.
    share_target: {
      action: "/share",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  };
}
