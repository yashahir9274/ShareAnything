import type { Metadata, Viewport } from "next";
import { Fraunces, IBM_Plex_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { DialogProvider } from "@/components/dialogs";
import { SceneBackground } from "@/components/scene-background";
import { ThemeWatcher } from "@/components/theme-watcher";
import { ViewportWatcher } from "@/components/viewport-watcher";
import { SITE_URL } from "@/lib/site";
import { THEME_BOOT_SCRIPT } from "@/lib/theme-boot";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const description =
  "A free online notepad you can share with a link. Write together live, add files, and lock it with a password. No sign-up.";

export const metadata: Metadata = {
  // Absolute URLs for link previews; set PUBLIC_URL to your domain in production.
  metadataBase: new URL(SITE_URL),
  title: { default: "ShareAnything: free online notepad you can share", template: "%s | ShareAnything" },
  description,
  applicationName: "ShareAnything",
  // iPhone/iPad: "Add to Home Screen" opens as its own app (needed there for notifications).
  appleWebApp: { capable: true, title: "ShareAnything", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "ShareAnything",
    title: "ShareAnything: free online notepad you can share",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "ShareAnything: free online notepad you can share",
    description,
  },
  // Notes and files are private-by-link; keep them out of search engines. Public pages opt in with
  // pageMetadata() (src/lib/site.ts), and only on production.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ff5c35",
  // Android: the on-screen keyboard shrinks the page instead of covering it.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${fraunces.variable} ${plexMono.variable} h-full antialiased`}
      // Browser extensions (e.g. ColorZilla's cz-shortcut-listen, Grammarly) add attributes
      // to <html>/<body> before React hydrates. This only ignores attribute differences on
      // these two elements, not their children.
      suppressHydrationWarning
    >
      <head>
        {/* Apply the saved/system theme before first paint (no flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col font-sans text-ink" suppressHydrationWarning>
        <ThemeWatcher />
        <ViewportWatcher />
        <SceneBackground />
        <DialogProvider>{children}</DialogProvider>
      </body>
    </html>
  );
}
