import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { formatClock, formatCurrency, todayISO } from '@/lib/format';
import { href } from '@/lib/links';
import type { Flight } from '@/types';

const ROWS = 6;

/** Letters on flaps, like the old boards in airports. Screen readers get the plain text. */
function Flaps({ text, length, row, className = '' }: { text: string; length: number; row: number; className?: string }) {
  const letters = text.toUpperCase().slice(0, length).padEnd(length).split('');
  return (
    <span className={`inline-flex gap-px [perspective:300px] sm:gap-[2px] ${className}`}>
      <span className="sr-only">{text}</span>
      {letters.map((letter, i) => (
        <span key={`${i}-${letter}`} aria-hidden="true" style={{ animationDelay: `${row * 70 + i * 22}ms` }}
          className="relative grid h-7 w-[14px] place-items-center rounded-[3px] bg-lagoon-800 font-display text-[19px] sm:h-8 sm:w-[19px] sm:text-[22px] font-semibold leading-none animate-flap after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-lagoon-900">
          {letter}
        </span>
      ))}
    </span>
  );
}

export function DepartureBoard({ flights }: { flights: Flight[] | null }) {
  const head = 'pb-3 pr-3 sm:pr-5 text-left text-sm font-semibold text-lagoon-200';
  return (
    <div className="rounded-xl bg-lagoon-900 p-3.5 text-white sm:p-6">
      <table className="w-full">
        <caption className="sr-only">The next departures. Select a flight to book it.</caption>
        <thead>
          <tr>
            <th scope="col" className={head}>Time</th>
            <th scope="col" className={head}>To</th>
            <th scope="col" className={`${head} hidden sm:table-cell`}>From</th>
            <th scope="col" className={`${head} hidden lg:table-cell`}>Flight</th>
            <th scope="col" className={`${head} hidden md:table-cell`}>Gate</th>
            <th scope="col" className={`${head} hidden lg:table-cell`}>Seats</th>
            <th scope="col" className={`${head} !pr-0 !text-right`}>Price</th>
          </tr>
        </thead>
        <tbody>
          {flights === null && Array.from({ length: ROWS }, (_, i) => (
            <tr key={i}><td colSpan={7} className="py-1.5"><div className="h-8 rounded bg-lagoon-800" /></td></tr>
          ))}
          {flights?.slice(0, ROWS).map((flight, row) => {
            const to = flight.arrivalAirport?.city?.name ?? flight.arrivalAirportId;
            return (
              <tr key={flight.id} className="group relative hover:bg-lagoon-800/60">
                <td className="py-1.5 pr-3 sm:pr-5 text-marigold-300"><Flaps text={formatClock(flight.departureTime)} length={5} row={row} /></td>
                <td className="py-1.5 pr-3 sm:pr-5">
                  {/* the link covers the whole row */}
                  <a href={href(`/flights/${flight.id}`)} className="after:absolute after:inset-0">
                    <Flaps text={to} length={9} row={row} />
                  </a>
                </td>
                <td className="hidden py-1.5 pr-3 sm:pr-5 sm:table-cell"><Flaps text={flight.departureAirportId} length={3} row={row} /></td>
                <td className="hidden py-1.5 pr-3 sm:pr-5 lg:table-cell"><Flaps text={flight.flightNumber} length={7} row={row} /></td>
                <td className="hidden py-1.5 pr-3 sm:pr-5 md:table-cell"><Flaps text={flight.boardingGate || '-'} length={3} row={row} /></td>
                <td className="hidden py-1.5 pr-3 sm:pr-5 font-display text-xl font-semibold tabular-nums lg:table-cell">{flight.totalSeats}</td>
                <td className="py-1.5 text-right font-display text-lg sm:text-xl font-semibold tabular-nums group-hover:text-marigold-300">{formatCurrency(flight.price)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {flights?.length === 0 && <p className="py-6 text-lagoon-100">No departures right now.</p>}
    </div>
  );
}

/** Flights of today and tomorrow that did not leave yet, earliest first. Null while loading. */
export function useNextDepartures(): Flight[] | null {
  const [flights, setFlights] = useState<Flight[] | null>(null);
  useEffect(() => {
    let current = true;
    const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString('en-CA');
    Promise.all([todayISO(), tomorrow].map((tripDate) => api.getFlights({ tripDate, sort: 'departureTime_ASC' })))
      .then((days) => { if (current) setFlights(days.flatMap((day) => (day.success ? day.data : []))); });
    return () => { current = false; };
  }, []);
  return flights;
}
