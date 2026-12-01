import type { MetadataRoute } from "next";

/**
 * One app for the whole site. Installing it (from any page) gives "ShareAnything",
 * which opens the start screen: type a note's name, start a new one, or pick a recent note.
 * Notes open inside the same app, so your name, recent notes and notifications are shared.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ShareAnything",
    short_name: "ShareAnything",
    description: "Instant shared notes and files. Write together live and share anything with a link.",
    start_url: "/?app=1",
    scope: "/",
    display: "standalone",
    background_color: "#e4e9ee",
    theme_color: "#ff5c35",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "New note", short_name: "New", url: "/?new=1", icons: [{ src: "/icon-192.png", sizes: "192x192" }] }],
  };
}
