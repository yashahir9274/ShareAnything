import { isValidNoteId } from "@/lib/note-types";

/** "team-plans", "/team-plans" or a full link → "team-plans". */
export function noteIdFrom(input: string): string | null {
  let value = input.trim();
  if (!value) return null;
  try {
    if (/^https?:\/\//i.test(value)) value = new URL(value).pathname;
  } catch {
    return null;
  }
  value = value.replace(/^\/+/, "").split(/[/?#]/)[0];
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  return isValidNoteId(value) ? value : null;
}
