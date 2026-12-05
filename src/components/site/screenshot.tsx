import Image, { type StaticImageData } from "next/image";
import snippetShare from "@/assets/screenshots/code-snippet-share-dialog.webp";
import chat from "@/assets/screenshots/note-chat-panel.webp";
import files from "@/assets/screenshots/note-files-tab.webp";
import fileShare from "@/assets/screenshots/file-share-qr-code.webp";
import collaboration from "@/assets/screenshots/live-collaboration-two-windows.webp";
import mobile from "@/assets/screenshots/mobile-shared-note.webp";
import locked from "@/assets/screenshots/password-locked-note.webp";
import protect from "@/assets/screenshots/password-protect-relock-options.webp";
import editor from "@/assets/screenshots/shared-note-editor.webp";

/**
 * Real screenshots of the app (captured from a production build with made-up trip-planning content, no personal data).
 * They load lazily, except a first screenshot marked `eager` that can appear in the first screen on a phone.
 * To refresh them, re-capture at 1440 × 900 (mobile 390 × 844), then export WebP at 1600 px wide (mobile 600 px).
 */
const SHOTS = {
  editor: {
    src: editor,
    alt: "A ShareAnything note titled “Weekend trip to the hills” with a packing list and plan, showing Live and two people in the note",
  },
  collaboration: {
    src: collaboration,
    alt: "The same note open in two browser windows side by side, each showing the other person’s edits",
  },
  chat: {
    src: chat,
    alt: "The Chat tab of a note: two people agreeing on train times, with the message box at the bottom",
  },
  files: {
    src: files,
    alt: "The Files tab of a note with a Python snippet, a PDF itinerary and a photo, plus the New snippet and Upload buttons",
  },
  fileShare: {
    src: fileShare,
    alt: "The Share file dialog for a PDF: its link, a Copy link button, a QR code, and Download and Share via apps buttons",
  },
  snippetShare: {
    src: snippetShare,
    alt: "The Share file dialog for a Python snippet, packing-check.py: its link, a Copy link button and a QR code",
  },
  protect: {
    src: protect,
    alt: "The Protect this note dialog with a password field and the Lock again after menu open, listing times from 5 minutes up",
  },
  locked: {
    src: locked,
    alt: "A locked note: only a password field and an Unlock note button, with none of the note’s text, files or chat",
  },
  mobile: {
    src: mobile,
    alt: "A shared note on a phone, with Document, Files and Chat tabs and the packing list below",
  },
} satisfies Record<string, { src: StaticImageData; alt: string }>;

export type ShotName = keyof typeof SHOTS;

/**
 * `eager`: for a screenshot that can show in the first screen on a phone (right after a short list of steps).
 * Lazy loading would hold it back, and it would become the page's largest paint. Everything lower stays lazy.
 */
export function Screenshot({ name, caption, eager = false }: { name: ShotName; caption: string; eager?: boolean }) {
  const shot = SHOTS[name];
  const phone = name === "mobile";
  return (
    <figure className={`site-shot${phone ? " site-shot--phone" : ""}`}>
      <Image
        src={shot.src}
        alt={shot.alt}
        sizes={phone ? "(min-width: 640px) 300px, 70vw" : "(min-width: 768px) 672px, 100vw"}
        loading={eager ? "eager" : "lazy"}
        quality={75}
      />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
