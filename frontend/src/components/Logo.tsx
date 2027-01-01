export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[26px] font-bold leading-none ${className}`}>
      <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
        <circle cx="20" cy="20" r="20" fill="#d2401d" />
        <path d="M3 27C12 19 24 22 37 17A20 20 0 0 1 3 30Z" fill="#082f2f" />
        <path d="M9 19L31 10C33 9 34 11 32 12L21 21L16 29L14 28L16 22L10 21C8 21 8 20 9 19Z" fill="#fff" />
      </svg>
      SkyHaven
    </span>
  );
}
