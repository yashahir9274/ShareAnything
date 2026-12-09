"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fileRawUrl, formatBytes, type NoteFile } from "@/lib/files";

/**
 * Voice messages: record in the browser (MediaRecorder), upload as an audio file in the
 * note's Files, and send it as a chat attachment. AAC in .m4a where the browser can record it
 * (plays on every phone); Opus in .webm otherwise. The length goes into the file name, because
 * browser-recorded files often don't say how long they are.
 */

export const VOICE_MAX_SECONDS = 5 * 60;
const TYPES = [
  { mime: "audio/mp4;codecs=mp4a.40.2", ext: "m4a" },
  { mime: "audio/mp4", ext: "m4a" },
  { mime: "audio/aac", ext: "aac" },
  { mime: "audio/webm;codecs=opus", ext: "webm" },
  { mime: "audio/webm", ext: "webm" },
  { mime: "audio/ogg;codecs=opus", ext: "ogg" },
];

export function canRecordVoice() {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** "voice-0m12s-20261202-142233.m4a" → 12 (seconds). */
export function voiceSeconds(name: string): number | null {
  const match = /^voice-(\d+)m(\d+)s-/.exec(name);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}
export const isVoiceMessage = (name: string) => voiceSeconds(name) !== null;

export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type RecorderState = "idle" | "starting" | "recording";

export function useVoiceRecorder({
  onError,
  onLimit,
}: {
  onError: (message: string) => void;
  /** Called with the recording when it reaches the maximum length and stops by itself. */
  onLimit: (file: File | null) => void;
}) {
  const [state, setState] = useState<RecorderState>("idle");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const startedAt = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const type = useRef(TYPES[0]);
  const finish = useRef<((file: File | null) => void) | null>(null);
  const onLimitRef = useRef(onLimit);
  useEffect(() => {
    onLimitRef.current = onLimit;
  }, [onLimit]);

  const cleanup = useCallback(() => {
    window.clearInterval(timer.current);
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
    setState("idle");
    setSeconds(0);
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  const start = useCallback(async () => {
    if (state !== "idle") return;
    if (!canRecordVoice()) {
      onError("This browser can’t record audio.");
      return;
    }
    setState("starting");
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (error) {
      setState("idle");
      const name = (error as DOMException)?.name;
      onError(
        name === "NotAllowedError" || name === "SecurityError"
          ? "Microphone access is blocked. Allow the microphone for this site in your browser’s settings, then try again."
          : name === "NotFoundError"
            ? "No microphone found."
            : "Couldn’t start the microphone.",
      );
      return;
    }
    type.current = TYPES.find((t) => MediaRecorder.isTypeSupported(t.mime)) ?? { mime: "", ext: "webm" };
    const media = new MediaRecorder(stream.current, type.current.mime ? { mimeType: type.current.mime, audioBitsPerSecond: 64000 } : undefined);
    chunks.current = [];
    media.ondataavailable = (event) => {
      if (event.data.size) chunks.current.push(event.data);
    };
    media.onstop = () => {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt.current) / 1000));
      const mime = (media.mimeType || type.current.mime || "audio/webm").split(";")[0];
      const blob = new Blob(chunks.current, { type: mime });
      const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
      const name = `voice-${Math.floor(elapsed / 60)}m${elapsed % 60}s-${stamp}.${type.current.ext}`;
      const done = finish.current;
      finish.current = null;
      cleanup();
      done?.(blob.size ? new File([blob], name, { type: mime }) : null);
    };
    recorder.current = media;
    media.start(1000);
    startedAt.current = Date.now();
    setSeconds(0);
    setState("recording");
    timer.current = window.setInterval(() => {
      const elapsed = (Date.now() - startedAt.current) / 1000;
      setSeconds(elapsed);
      if (elapsed >= VOICE_MAX_SECONDS && recorder.current?.state === "recording" && !finish.current) {
        finish.current = (file) => onLimitRef.current(file);
        recorder.current.stop();
      }
    }, 250);
  }, [state, onError, cleanup]);

  /** Stops and resolves to the recorded file (null if nothing was recorded). */
  const stop = useCallback(
    () =>
      new Promise<File | null>((resolve) => {
        const media = recorder.current;
        if (!media || media.state === "inactive") return resolve(null);
        finish.current = resolve;
        media.stop();
      }),
    [],
  );

  const cancel = useCallback(() => {
    finish.current = null;
    const media = recorder.current;
    if (media && media.state !== "inactive") {
      media.onstop = () => cleanup();
      media.stop();
    } else cleanup();
  }, [cleanup]);

  return { state, seconds, start, stop, cancel };
}

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1.2" />
      <rect x="14" y="5" width="4" height="14" rx="1.2" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-4 w-4 translate-x-px" fill="currentColor" aria-hidden>
      <path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z" />
    </svg>
  );
}

/** A voice message in the chat: play/pause, progress you can tap to jump, and its length. */
export function VoicePlayer({ file, mine }: { file: NoteFile; mine: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [failed, setFailed] = useState(false);
  const total = voiceSeconds(file.name) ?? 0;

  function toggle() {
    const el = audio.current;
    if (!el) return;
    if (el.paused) {
      // Only one voice message plays at a time.
      document.querySelectorAll<HTMLAudioElement>("audio[data-voice]").forEach((other) => other !== el && other.pause());
      void el.play().catch(() => setFailed(true));
    } else el.pause();
  }

  function seek(event: React.PointerEvent<HTMLDivElement>) {
    const el = audio.current;
    if (!el || !total) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const duration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : total;
    el.currentTime = ratio * duration;
    setPosition(el.currentTime);
  }

  // Before playing: its length. Once started: where you are / its length.
  const shown = playing || position > 0 ? `${clock(position)} / ${clock(total)}` : clock(total);
  const progress = total ? Math.min(100, (position / total) * 100) : 0;

  return (
    <div className={`flex w-64 max-w-full items-center gap-2.5 rounded-2xl border p-2 pr-3 shadow-sm ${mine ? "border-accent/30 bg-accent-soft" : "border-line bg-surface"}`}>
      <audio
        ref={audio}
        data-voice
        src={fileRawUrl(file.id)}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPosition(0);
        }}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onError={() => setFailed(true)}
      />
      <button
        type="button"
        onClick={toggle}
        disabled={failed}
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition hover:brightness-105 active:scale-95 disabled:bg-ink/20"
      >
        <PlayIcon playing={playing} />
      </button>
      <div className="min-w-0 flex-1">
        <div
          role="slider"
          aria-label="Position"
          aria-valuemin={0}
          aria-valuemax={Math.round(total)}
          aria-valuenow={Math.round(position)}
          tabIndex={-1}
          onPointerDown={seek}
          className="relative h-6 cursor-pointer touch-none"
        >
          <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink/15" />
          <span className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-accent" style={{ width: `${progress}%` }} />
          <span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${progress}%` }} />
        </div>
        <p className="flex justify-between text-[11px] tabular-nums text-ink-muted">
          <span>{failed ? "Can’t play here" : shown}</span>
          {failed ? (
            <a href={fileRawUrl(file.id, true)} download className="font-medium text-accent">
              Download ({formatBytes(file.size)})
            </a>
          ) : (
            <span>Voice message</span>
          )}
        </p>
      </div>
    </div>
  );
}
