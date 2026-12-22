export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2.5 font-bold [font-stretch:112%]">
      <svg viewBox="0 0 32 32" aria-hidden className="size-7">
        <rect width="32" height="32" rx="6" className="fill-in" />
        <path d="M8 8h16v4H8zM8 20h6v4H8z" className="fill-on-in" />
        <path d="M8 14h11v4H8z" className="fill-on-in opacity-60" />
      </svg>
      Finance Tracker
    </span>
  );
}
