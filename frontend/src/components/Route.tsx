import type { Flight } from '@/types';
import { durationMinutes, formatClock, formatDuration } from '@/lib/format';

/** Times and airports of a flight with the line between them. */
export function Route({ flight, size = 'md' }: { flight: Flight; size?: 'md' | 'lg' }) {
  const time = size === 'lg' ? 'text-5xl sm:text-6xl' : 'text-[40px]';
  const side = (iso: string, code: string, city?: string) => (
    <>
      <span className={`block font-display font-bold leading-none tabular-nums ${time}`}>{formatClock(iso)}</span>
      <span className="mt-1 block text-base text-ink-600"><b className="font-semibold text-ink-900">{code}</b> {city}</span>
    </>
  );
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-start gap-3 sm:gap-5">
      <div>{side(flight.departureTime, flight.departureAirportId, flight.departureAirport?.city?.name)}</div>
      <div className={size === 'lg' ? 'pt-3 sm:pt-4' : 'pt-1.5'}>
        <div className="flex items-center text-lagoon-500" aria-hidden="true">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-current" />
          <span className="h-0.5 flex-1 bg-current" />
          <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 fill-current"><path d="M22 12c0-1-1-1.600-2.300-1.600H15L9.500 2.500H7.400l2.600 7.900H5.600L3.800 8H2.200l1.100 4-1.100 4h1.600l1.800-2.400H10l-2.600 7.900h2.100l5.500-7.900h4.700C21 13.600 22 13 22 12z" /></svg>
          <span className="h-0.5 flex-1 bg-current" />
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-current" />
        </div>
        <p className="mt-1 text-center text-sm text-ink-600">{formatDuration(durationMinutes(flight.departureTime, flight.arrivalTime))}<span className="hidden sm:inline">, direct</span></p>
      </div>
      <div className="text-right">{side(flight.arrivalTime, flight.arrivalAirportId, flight.arrivalAirport?.city?.name)}</div>
    </div>
  );
}
