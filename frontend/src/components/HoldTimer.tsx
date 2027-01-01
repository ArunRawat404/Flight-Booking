import { useEffect, useState } from 'react';

/** Same as BOOKING_EXPIRY_MS in the booking service. */
const HOLD_MS = 5 * 60 * 1000;

/** Counts down how long the seats are still held. onEnd is called once when the time is over. */
export function HoldTimer({ since, onEnd }: { since?: string; onEnd: () => void }) {
  const end = new Date(since ?? Date.now()).getTime() + HOLD_MS;
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));

  useEffect(() => {
    const timer = setInterval(() => setLeft(Math.max(0, end - Date.now())), 500);
    return () => clearInterval(timer);
  }, [end]);
  const over = left === 0;
  useEffect(() => { if (over) onEnd(); }, [over, onEnd]);

  const minutes = Math.floor(left / 60000);
  const seconds = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const soon = left < 60000;

  return (
    <div className="rounded-xl bg-lagoon-900 px-5 py-4 text-white">
      <div className="flex items-baseline justify-between gap-4">
        <p>{over ? 'Your seats are on sale again' : 'Your seats are held for'}</p>
        <p role="timer" className={`font-display text-4xl font-bold leading-none tabular-nums ${soon ? 'text-flame-400' : 'text-marigold-300'}`}>{minutes}:{seconds}</p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-lagoon-700" aria-hidden="true">
        <div className={`h-full origin-left rounded-full ${soon ? 'bg-flame-400' : 'bg-marigold-300'}`} style={{ transform: `scaleX(${left / HOLD_MS})`, transition: 'transform .5s linear' }} />
      </div>
    </div>
  );
}
