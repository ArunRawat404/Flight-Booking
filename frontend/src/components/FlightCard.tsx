import type { Flight } from '@/types';
import { formatCurrency } from '@/lib/format';
import { href } from '@/lib/links';
import { Route } from '@/components/Route';

const FEW_SEATS = 15;

/** One result, as a boarding pass with the price on the stub. */
export function FlightCard({ flight, travelers = 1, label }: { flight: Flight; travelers?: number; label?: string }) {
  const few = flight.totalSeats <= FEW_SEATS;
  return (
    <article className="ticket animate-fade-up">
      <div className="flex-1 p-5 sm:px-7 sm:py-6">
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-ink-600">
          <span className="font-semibold text-ink-900">{flight.flightNumber}</span>
          <span className="capitalize">{flight.airplaneDetails?.modelNumber}</span>
          <span>Gate {flight.boardingGate || 'open later'}</span>
          <span className={few ? 'font-semibold text-danger-600' : ''}>{few ? `Only ${flight.totalSeats} seats left` : `${flight.totalSeats} seats left`}</span>
        </div>
        <Route flight={flight} />
      </div>
      <div className="ticket-stub flex items-center justify-between gap-4 md:flex-col md:items-stretch md:justify-center md:gap-3 md:px-6">
        <div>
          {label && <span className="badge mb-1 bg-marigold-300 text-ink-950">{label}</span>}
          <p className="font-display text-[34px] font-bold leading-none tabular-nums">{formatCurrency(flight.price)}</p>
          <p className="text-sm text-ink-600">{travelers > 1 ? `each, ${formatCurrency(flight.price * travelers)} for ${travelers}` : 'for one'}</p>
        </div>
        <a href={href(`/flights/${flight.id}?travelers=${travelers}`)} aria-label={`Select ${flight.flightNumber}`} className="btn-dark">Select</a>
      </div>
    </article>
  );
}

export function FlightCardSkeleton() {
  return (
    <div className="ticket" aria-hidden="true">
      <div className="flex-1 space-y-4 p-6"><div className="skeleton h-5 w-52" /><div className="skeleton h-12 w-full" /><div className="skeleton h-4 w-40" /></div>
      <div className="ticket-stub grid place-items-center md:px-6"><div className="skeleton h-12 w-full" /></div>
    </div>
  );
}
