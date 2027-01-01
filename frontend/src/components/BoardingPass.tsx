import type { Booking } from '@/types';
import { formatClock, formatCurrency } from '@/lib/format';
import { Route } from '@/components/Route';

export const bookingRef = (id: number) => `SKY${String(id).padStart(5, '0')}`;

/** Bars made from the booking number. It looks like a real one, but there is no scanner for it. */
function Barcode({ value }: { value: string }) {
  const bits = [...value].flatMap((char, i) => [...((char.charCodeAt(0) * (i + 7) * 37) % 512).toString(2).padStart(9, '0')]);
  let x = 0;
  const bars = bits.map((bit, i) => {
    const width = bit === '1' ? 3 : 1.5;
    const bar = i % 2 === 0 ? <rect key={i} x={x} width={width} height="48" /> : null;
    x += width;
    return bar;
  });
  return <svg viewBox={`0 0 ${x} 48`} preserveAspectRatio="none" className="h-14 w-full fill-ink-950" aria-hidden="true">{bars}</svg>;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className="font-display text-2xl font-bold leading-tight">{value}</dd>
    </div>
  );
}

export function BoardingPass({ booking, name }: { booking: Booking; name: string }) {
  const { flight } = booking;
  const boarding = flight && new Date(new Date(flight.departureTime).getTime() - 40 * 60000).toISOString();
  return (
    <section aria-label={`Boarding pass ${bookingRef(booking.id)}`} className="ticket [--stub:172px] md:[--stub:230px]">
      <div className="flex-1">
        <div className="flex items-center justify-between gap-4 rounded-t-[14px] bg-marigold-400 px-5 py-3 sm:px-7 md:rounded-tr-none">
          <span className="font-display text-2xl font-bold">Boarding pass</span>
          <span className="font-semibold">{flight && new Date(flight.departureTime).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
        <div className="p-5 sm:px-7 sm:py-6">
          {flight && <Route flight={flight} size="lg" />}
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
            <Detail label="Flight" value={flight?.flightNumber ?? `#${booking.flightId}`} />
            <Detail label="Boarding" value={boarding ? formatClock(boarding) : '--:--'} />
            <Detail label="Gate" value={flight?.boardingGate || 'Open later'} />
            <Detail label="Seats" value={String(booking.noOfSeats)} />
          </dl>
        </div>
      </div>
      <div className="ticket-stub flex flex-col justify-center gap-3 px-2 md:px-6">
        <dl className="flex justify-between gap-4 md:block md:space-y-2">
          <div><dt className="text-sm text-ink-600">Traveller</dt><dd className="truncate font-semibold">{name}</dd></div>
          <div><dt className="text-sm text-ink-600">Paid</dt><dd className="font-semibold">{formatCurrency(booking.totalCost)}</dd></div>
        </dl>
        <Barcode value={bookingRef(booking.id)} />
        <p className="text-center font-display text-xl font-semibold leading-none">{bookingRef(booking.id)}</p>
      </div>
    </section>
  );
}
