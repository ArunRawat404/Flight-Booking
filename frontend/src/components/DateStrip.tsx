import { useEffect, useRef } from 'react';
import { formatCurrency } from '@/lib/format';

export interface DayPrice {
  /** yyyy-mm-dd */
  date: string;
  /** Lowest price of the day, null when nothing flies. */
  price: number | null;
}

interface DateStripProps {
  days: DayPrice[];
  loading: boolean;
  selected: string;
  onSelect: (date: string) => void;
}

/** The next two weeks with the lowest price of each day, so nobody has to search day by day. */
export function DateStrip({ days, loading, selected, onSelect }: DateStripProps) {
  const list = useRef<HTMLDivElement>(null);
  const lowest = Math.min(...days.map((d) => d.price ?? Infinity));

  // bring the selected day into view without moving the page itself
  useEffect(() => {
    const strip = list.current;
    const day = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && day) strip.scrollLeft = day.offsetLeft - strip.clientWidth / 2 + day.clientWidth / 2;
  }, [selected, days.length]);

  return (
    <div ref={list} role="group" aria-label="Lowest price per day" className="no-scrollbar relative flex gap-1.5 overflow-x-auto py-1">
      {days.map(({ date, price }) => {
        const day = new Date(`${date}T12:00`);
        const isLowest = price !== null && price === lowest;
        return (
          <button
            key={date}
            type="button"
            aria-pressed={date === selected}
            disabled={!loading && price === null}
            onClick={() => onSelect(date)}
            className="group min-w-[92px] flex-1 rounded-lg border border-ink-200 bg-white px-2 py-2.5 text-center transition-colors hover:border-ink-900 disabled:bg-ink-50 disabled:text-ink-600 disabled:hover:border-ink-200 aria-pressed:border-lagoon-900 aria-pressed:bg-lagoon-900 aria-pressed:text-white"
          >
            <span className="block text-sm">{day.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
            <span className="block font-display text-2xl font-bold leading-tight">{day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
            <span className={`block text-sm tabular-nums ${isLowest ? 'font-bold text-success-600 group-aria-pressed:text-marigold-300' : ''}`}>
              {loading ? '…' : price === null ? 'No flights' : formatCurrency(price)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
