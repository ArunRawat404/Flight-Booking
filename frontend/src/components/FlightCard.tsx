import { Plane, Clock, Users, Tag, ArrowRight } from 'lucide-react';
import type { Flight } from '@/types';
import { formatTime, formatDate, formatDuration, durationMinutes, formatCurrency } from '@/lib/format';

export function FlightCard({ flight, travelers = 1, onSelect }: { flight: Flight; travelers?: number; onSelect: () => void }) {
  const dur = durationMinutes(flight.departureTime, flight.arrivalTime);
  const depCity = flight.departureAirport?.city?.name ?? flight.departureAirportId;
  const arrCity = flight.arrivalAirport?.city?.name ?? flight.arrivalAirportId;
  const lowSeats = flight.totalSeats <= 15;

  return (
    <div className="card p-5 hover:shadow-md hover:border-sky-200 transition-all duration-200 group animate-fade-up">
      <div className="flex flex-col lg:flex-row gap-5 lg:items-center">
        <div className="flex items-center gap-3 lg:w-44 shrink-0">
          <div className="grid place-items-center w-11 h-11 rounded-xl bg-sky-50 text-sky-600">
            <Plane className="w-5 h-5 -rotate-45" />
          </div>
          <div>
            <p className="font-semibold text-ink-900">{flight.flightNumber}</p>
            <p className="text-xs text-ink-400">{flight.airplaneDetails?.modelNumber ?? 'Aircraft'}</p>
          </div>
        </div>

        <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div>
            <p className="text-2xl font-display font-bold text-ink-900">{formatTime(flight.departureTime)}</p>
            <p className="text-sm text-ink-600 font-medium">{flight.departureAirportId}</p>
            <p className="text-xs text-ink-400">{depCity}</p>
          </div>
          <div className="flex flex-col items-center px-2">
            <p className="text-xs text-ink-400 mb-1">{formatDate(flight.departureTime)}</p>
            <div className="flex items-center gap-1 w-full">
              <div className="h-px flex-1 bg-ink-200" />
              <Plane className="w-4 h-4 text-sky-500 -rotate-45" />
              <div className="h-px flex-1 bg-ink-200" />
            </div>
            <p className="text-xs text-ink-500 mt-1 flex items-center gap-1">
              <Clock className="w-3 h-3" /> {formatDuration(dur)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-display font-bold text-ink-900">{formatTime(flight.arrivalTime)}</p>
            <p className="text-sm text-ink-600 font-medium">{flight.arrivalAirportId}</p>
            <p className="text-xs text-ink-400">{arrCity}</p>
          </div>
        </div>

        <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:w-40 shrink-0 gap-3">
          <div className="text-left lg:text-right">
            <p className="text-2xl font-display font-bold text-sky-600">{formatCurrency(flight.price)}</p>
            <p className="text-xs text-ink-400">per traveler</p>
          </div>
          <button onClick={onSelect} className="btn-primary text-sm group-hover:gap-3">
            Select <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-ink-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <span className="flex items-center gap-1.5 text-ink-500">
          <Tag className="w-3.5 h-3.5" /> Gate {flight.boardingGate || '—'}
        </span>
        <span className={`flex items-center gap-1.5 ${lowSeats ? 'text-danger-600 font-semibold' : 'text-ink-500'}`}>
          <Users className="w-3.5 h-3.5" />
          {flight.totalSeats} seats left{travelers > 1 ? ` (need ${travelers})` : ''}
        </span>
      </div>
    </div>
  );
}

export function FlightCardSkeleton() {
  return (
    <div className="card p-5">
      <div className="flex flex-col lg:flex-row gap-5 lg:items-center">
        <div className="flex items-center gap-3 lg:w-44">
          <div className="skeleton w-11 h-11 rounded-xl" />
          <div className="space-y-2">
            <div className="skeleton h-4 w-20" />
            <div className="skeleton h-3 w-14" />
          </div>
        </div>
        <div className="flex-1 grid grid-cols-[1fr_auto_1fr] gap-3">
          <div className="space-y-2"><div className="skeleton h-7 w-20" /><div className="skeleton h-4 w-12" /><div className="skeleton h-3 w-16" /></div>
          <div className="flex flex-col items-center gap-2"><div className="skeleton h-3 w-16" /><div className="skeleton h-3 w-12" /></div>
          <div className="text-right space-y-2"><div className="skeleton h-7 w-20 ml-auto" /><div className="skeleton h-4 w-12 ml-auto" /><div className="skeleton h-3 w-16 ml-auto" /></div>
        </div>
        <div className="lg:w-40 flex justify-end"><div className="skeleton h-10 w-28 rounded-xl" /></div>
      </div>
    </div>
  );
}
