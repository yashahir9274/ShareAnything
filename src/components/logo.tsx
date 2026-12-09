/**
 * The ShareAnything mark: a coral page with a dog-eared corner and an ink slash,
 * because every note lives at shareanything.top/<name>.
 * Same artwork as src/app/icon.svg (the source for every icon: run `npm run brand` after changing it).
 */
export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M0 14A14 14 0 0 1 14 0H46L64 18V50A14 14 0 0 1 50 64H14A14 14 0 0 1 0 50Z" fill="#ff5c35" />
      <path d="M46 0V12A6 6 0 0 0 52 18H64Z" fill="#ffc2b0" />
      <path d="M33.5 13H45L30.5 53H19Z" fill="#0b1420" />
    </svg>
  );
}

/** Mark + name + tagline, used at the top-left of every page. */
export function Brand({ tagline }: { tagline: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 sm:gap-3">
      <LogoMark className="h-9 w-9 shrink-0 transition group-hover:-rotate-6 sm:h-11 sm:w-11" />
      {/* Where the name is hidden, screen readers still get it, so the logo link has a name. */}
      <span className="sr-only min-[420px]:hidden">ShareAnything</span>
      {/* Very narrow phones: the logo mark alone (the header buttons need the room). */}
      <span className="hidden min-w-0 min-[420px]:block">
        <span className="block truncate font-display text-[1.35rem] leading-none tracking-tight text-ink transition group-hover:text-accent sm:text-[1.85rem]">
          ShareAnything
        </span>
        <span className="mt-1 block truncate text-xs text-ink/75 sm:text-sm">{tagline}</span>
      </span>
    </span>
  );
}
