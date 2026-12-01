import { randomBytes } from "crypto";
import { promises as fs, readFileSync } from "fs";
import path from "path";

/**
 * Blocked words, managed in the admin panel. Matching ignores case and works on whole
 * words ("ass" blocks "Ass" but not "class"); a phrase matches with any spacing.
 * Stored in .data/blocked-words.json.
 */

const FILE = path.join(process.cwd(), ".data", "blocked-words.json");
export const BLOCKED_LIMITS = { max: 1000, wordMax: 60 } as const;

let words: string[] = [];
let anyPattern: RegExp | null = null;
let completePattern: RegExp | null = null;

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function compile() {
  if (!words.length) {
    anyPattern = completePattern = null;
    return;
  }
  // Longest first, so a phrase wins over a word inside it.
  const body = [...words]
    .sort((a, b) => b.length - a.length)
    .map((word) => escape(word).replace(/\s+/g, "\\s+"))
    .join("|");
  const before = "(?<![\\p{L}\\p{N}_])";
  anyPattern = new RegExp(`${before}(?:${body})(?![\\p{L}\\p{N}_])`, "giu");
  // "Complete" = followed by a space or punctuation, so a word still being typed ("clas…") isn't caught.
  completePattern = new RegExp(`${before}(?:${body})(?=[^\\p{L}\\p{N}_])`, "giu");
}

/** Trim, collapse spaces, drop empties and case-insensitive duplicates. */
export function cleanWordList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== "string") continue;
    const word = item.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, BLOCKED_LIMITS.wordMax);
    const key = word.toLowerCase();
    if (!word || seen.has(key)) continue;
    seen.add(key);
    out.push(word);
    if (out.length >= BLOCKED_LIMITS.max) break;
  }
  return out;
}

/** Loads the list once at startup (synchronously, so every check after that is ready). */
export function loadBlockedWords() {
  try {
    words = cleanWordList(JSON.parse(readFileSync(FILE, "utf8")));
  } catch {
    words = [];
  }
  compile();
}

export function getBlockedWords() {
  return [...words];
}

export async function setBlockedWords(input: unknown) {
  words = cleanWordList(input);
  compile();
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const temp = `${FILE}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(temp, JSON.stringify(words), "utf8");
  await fs.rename(temp, FILE);
  return getBlockedWords();
}

/** The first blocked word in the text (as written there), or null. */
export function findBlocked(text: string): string | null {
  if (!anyPattern || !text) return null;
  anyPattern.lastIndex = 0;
  return anyPattern.exec(text)?.[0] ?? null;
}

function countComplete(text: string) {
  if (!completePattern || !text) return new Map<string, number>();
  const counts = new Map<string, number>();
  for (const match of text.matchAll(completePattern)) {
    const key = match[0].toLowerCase().replace(/\s+/g, " ");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

/**
 * For live documents: a blocked word that is new in `after` (finished words only).
 * Words already in a note before they were blocked don't stop people editing it.
 */
export function findNewBlocked(before: string, after: string): string | null {
  if (!completePattern) return null;
  const old = countComplete(before);
  for (const [word, count] of countComplete(after)) {
    if (count > (old.get(word) ?? 0)) return word;
  }
  return null;
}

/** Replaces blocked words with asterisks (for names shown to others). */
export function maskBlocked(text: string) {
  if (!anyPattern || !text) return text;
  return text.replace(anyPattern, (match) => "*".repeat(match.length));
}

export function blockedMessage(word: string) {
  return `“${word}” isn’t allowed here.`;
}
