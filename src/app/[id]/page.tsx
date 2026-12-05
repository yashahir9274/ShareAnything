import { Suspense } from "react";
import { notFound } from "next/navigation";
import { NoteShell } from "@/components/note-shell";
import { Notepad } from "@/components/notepad";
import { isValidNoteId } from "@/lib/note-types";

type NotePageProps = {
  params: Promise<{ id: string }>;
};

async function NoteEditor({ params }: NotePageProps) {
  const { id } = await params;
  if (!isValidNoteId(id)) notFound();
  return <Notepad key={id} noteId={id} />;
}


export async function generateMetadata({ params }: NotePageProps) {
  const { id } = await params;
  return {
    title: { absolute: `ShareAnything / ${id}` },
    description: "A shared note on ShareAnything.",
    // Installing from a note gives the one site-wide app (src/app/manifest.ts), which opens
    // the start screen. Old per-note installs keep working: /manifest/<id> is still served.
  };
}

export default function NotePage({ params }: NotePageProps) {
  return (
    <Suspense fallback={<NoteShell />}>
      <NoteEditor params={params} />
    </Suspense>
  );
}
