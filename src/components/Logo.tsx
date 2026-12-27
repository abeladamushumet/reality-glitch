import { hrefFor } from '@/app/router';

export function Logo() {
  return (
    <a href={hrefFor('home')} className="flex items-center gap-2.5 rounded-sm">
      <svg viewBox="4 6 26 20" className="h-4" aria-hidden="true">
        <path d="M7 7h18v5H7z" className="fill-violet" />
        <path d="M11 13.5h18v5H11z" className="fill-ink" />
        <path d="M5 20h18v5H5z" className="fill-cyan" />
      </svg>
      <span className="font-display text-[1.05rem] font-semibold [font-stretch:112%]">
        Reality Glitch
      </span>
    </a>
  );
}
