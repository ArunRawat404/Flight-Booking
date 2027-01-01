import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useRoute, useNavigate } from '@/lib/router';
import { api } from '@/lib/api';
import { cityName, useAirports } from '@/lib/airports';
import { durationMinutes, formatCurrency, formatDateLong, tomorrowISO } from '@/lib/format';
import type { Flight } from '@/types';
import { AirportPicker } from '@/components/AirportPicker';
import { DateStrip, type DayPrice } from '@/components/DateStrip';
import { FlightCard, FlightCardSkeleton } from '@/components/FlightCard';
import { EmptyState, ErrorBanner } from '@/components/Feedback';
import { Stepper } from '@/components/Stepper';

const DAYS = 14;

type Sort = 'cheapest' | 'earliest' | 'fastest';
const SORTS: { key: Sort; label: string }[] = [
  { key: 'cheapest', label: 'Cheapest' },
  { key: 'earliest', label: 'Earliest' },
  { key: 'fastest', label: 'Fastest' },
];

const PARTS_OF_DAY = [
  { key: 'morning', label: 'Before noon', from: 0, to: 12 },
  { key: 'afternoon', label: 'Noon to 6 pm', from: 12, to: 18 },
  { key: 'evening', label: 'After 6 pm', from: 18, to: 24 },
];

const dayOf = (flight: Flight) => new Date(flight.departureTime).toLocaleDateString('en-CA');
const duration = (flight: Flight) => durationMinutes(flight.departureTime, flight.arrivalTime);

function sortFlights(flights: Flight[], sort: Sort): Flight[] {
  const byTime = (a: Flight, b: Flight) => a.departureTime.localeCompare(b.departureTime);
  return [...flights].sort((a, b) =>
    (sort === 'cheapest' ? a.price - b.price : sort === 'fastest' ? duration(a) - duration(b) : 0) || byTime(a, b));
}

export function SearchPage() {
  const route = useRoute();
  const nav = useNavigate();
  const airports = useAirports();

  const from = route.query.get('from') ?? 'BLR';
  const to = route.query.get('to') ?? 'DEL';
  const date = route.query.get('date') ?? tomorrowISO();
  const travelers = Math.max(1, Number(route.query.get('travelers')) || 1);

  // All days of the route at once. Changing the day, people or filters is instant then, without another search
  const [flights, setFlights] = useState<Flight[] | null>(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<Sort>('cheapest');
  const [part, setPart] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setFlights(null);
    setError('');
    api.getFlights({ trips: `${from}-${to}` }).then((res) => {
      if (!current) return;
      if (res.success) setFlights(res.data);
      else { setFlights([]); setError(res.message); }
    });
    return () => { current = false; };
  }, [from, to]);

  const change = (changes: Record<string, string | number>) => {
    const query = new URLSearchParams({ from, to, date, travelers: String(travelers) });
    Object.entries(changes).forEach(([key, value]) => query.set(key, String(value)));
    nav(`/search?${query}`);
  };

  const bookable = useMemo(() => (flights ?? []).filter((f) => f.totalSeats >= travelers), [flights, travelers]);

  const days: DayPrice[] = useMemo(() => Array.from({ length: DAYS }, (_, i) => {
    const day = new Date(Date.now() + i * 86400000).toLocaleDateString('en-CA');
    const prices = bookable.filter((f) => dayOf(f) === day).map((f) => f.price);
    return { date: day, price: prices.length ? Math.min(...prices) : null };
  }), [bookable]);

  const ofDay = useMemo(() => bookable.filter((f) => dayOf(f) === date), [bookable, date]);
  const chosen = PARTS_OF_DAY.find((p) => p.key === part);
  const shown = sortFlights(ofDay.filter((f) => {
    const hour = new Date(f.departureTime).getHours();
    return !chosen || (hour >= chosen.from && hour < chosen.to);
  }), sort);

  const cheapest = Math.min(...ofDay.map((f) => f.price));
  const fastest = Math.min(...ofDay.map(duration));
  const labelOf = (f: Flight) => {
    if (ofDay.length < 2) return undefined;
    if (f.price === cheapest) return 'Cheapest';
    return duration(f) === fastest ? 'Fastest' : undefined;
  };
  const nextDay = days.find((d) => d.price !== null && d.date > date) ?? days.find((d) => d.price !== null);

  return (
    <div className="min-h-screen bg-ink-50 pt-[68px]">
      <section className="bg-marigold-400" aria-label="Your search">
        <div className="page grid gap-x-8 gap-y-5 py-6 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto] lg:items-center">
          <OnPoster><AirportPicker label="From" value={from} airports={airports} exclude={to} onChange={(code) => change({ from: code })} /></OnPoster>
          <button type="button" aria-label="Swap from and to" onClick={() => change({ from: to, to: from })}
            className="hidden h-11 w-11 place-items-center rounded-full bg-lagoon-900 text-white transition-colors hover:bg-lagoon-700 lg:grid">
            <ArrowLeftRight className="h-5 w-5" />
          </button>
          <OnPoster><AirportPicker label="To" value={to} airports={airports} exclude={from} onChange={(code) => change({ to: code })} /></OnPoster>
          <OnPoster>
            <span className="block pb-1 text-sm font-semibold text-ink-800">Travellers</span>
            <Stepper value={travelers} unit="traveller" onChange={(n) => change({ travelers: n })} />
          </OnPoster>
        </div>
      </section>

      <div className="page py-8">
        <DateStrip days={days} loading={flights === null} selected={date} onSelect={(day) => change({ date: day })} />

        <div className="mb-5 mt-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h1 className="text-[40px] font-bold leading-none">{cityName(airports, from)} to {cityName(airports, to)}</h1>
            <p className="mt-1.5 text-ink-600" aria-live="polite">
              {formatDateLong(`${date}T12:00`)}. {flights === null ? 'Searching flights' : `${shown.length} ${shown.length === 1 ? 'flight' : 'flights'} found`}
              {shown.length > 0 && <>, from <b className="font-semibold text-ink-900">{formatCurrency(Math.min(...shown.map((f) => f.price)))}</b></>}
            </p>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div role="group" aria-label="Sort by" className="flex flex-wrap gap-2">
              {SORTS.map((s) => <button key={s.key} type="button" className="chip" aria-pressed={sort === s.key} onClick={() => setSort(s.key)}>{s.label}</button>)}
            </div>
            <div role="group" aria-label="Departure time" className="flex flex-wrap gap-2">
              {PARTS_OF_DAY.map((p) => <button key={p.key} type="button" className="chip" aria-pressed={part === p.key} onClick={() => setPart(part === p.key ? null : p.key)}>{p.label}</button>)}
            </div>
          </div>
        </div>

        {error && <ErrorBanner message={error} />}

        <div className="grid gap-4">
          {flights === null && Array.from({ length: 3 }, (_, i) => <FlightCardSkeleton key={i} />)}
          {shown.map((flight) => <FlightCard key={flight.id} flight={flight} travelers={travelers} label={labelOf(flight)} />)}
        </div>

        {flights !== null && !error && shown.length === 0 && (
          <EmptyState
            title={part ? 'Nothing at this time of day' : 'No flights on this day'}
            description={part ? 'There are flights at other times on the same day.' : nextDay ? 'Pick another day above, or go to the next one with seats.' : 'Nobody flies this route right now. Try another city.'}
            action={part
              ? <button className="btn-dark" onClick={() => setPart(null)}>Show all times</button>
              : nextDay && <button className="btn-dark" onClick={() => change({ date: nextDay.date })}>Show {new Date(`${nextDay.date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</button>}
          />
        )}
      </div>
    </div>
  );
}

/** White card on the marigold bar, so the fields keep their contrast. */
function OnPoster({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl bg-white px-4 pb-3 pt-3.5">{children}</div>;
}
