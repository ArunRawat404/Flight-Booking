import { useEffect, useState } from 'react';
import { useRoute, useNavigate, matchRoute, signInPath } from '@/lib/router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatCurrency, formatDateLong } from '@/lib/format';
import { href } from '@/lib/links';
import type { Flight } from '@/types';
import { CityPoster } from '@/components/art/CityPoster';
import { EmptyState, ErrorBanner } from '@/components/Feedback';
import { Route } from '@/components/Route';
import { MAX_SEATS, Stepper } from '@/components/Stepper';

const RULES = [
  { title: 'Held for 5 minutes', text: 'Your seats are yours while you pay. Nobody else can take them.' },
  { title: 'Free to cancel', text: 'Cancel any time before take off and get the full amount back.' },
  { title: 'The price stays', text: 'You pay what you see here, even if it goes up later.' },
];

export function FlightDetailPage() {
  const route = useRoute();
  const nav = useNavigate();
  const { user } = useAuth();
  const id = Number(matchRoute('/flights/:id', route.path)?.id);

  const [flight, setFlight] = useState<Flight | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [seats, setSeats] = useState(Math.max(1, Number(route.query.get('travelers')) || 1));
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    let current = true;
    setLoading(true);
    api.getFlight(id).then((res) => {
      if (!current) return;
      setLoading(false);
      if (res.success) { setFlight(res.data); setError(''); }
      else { setFlight(null); setError(res.message); }
    });
    return () => { current = false; };
  }, [id]);

  if (loading) {
    return (
      <div className="page min-h-screen pt-[108px]" aria-busy="true">
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]"><div className="skeleton h-80" /><div className="skeleton h-96" /></div>
      </div>
    );
  }
  if (!flight) {
    return (
      <div className="page min-h-screen pt-[108px]">
        <EmptyState isPage title="This flight is not available" description={error} action={<a href={href('/search')} className="btn-dark">Search flights</a>} />
      </div>
    );
  }

  const from = flight.departureAirport?.city?.name ?? flight.departureAirportId;
  const to = flight.arrivalAirport?.city?.name ?? flight.arrivalAirportId;
  const cancelled = flight.status === 'cancelled';
  const max = Math.min(MAX_SEATS, flight.totalSeats);

  const book = async () => {
    if (!user) return nav(signInPath());
    setBooking(true);
    setError('');
    const res = await api.createBooking(flight.id, seats);
    setBooking(false);
    if (res.success) nav(`/booking/${res.data.id}`);
    else setError(res.message);
  };

  return (
    <div className="min-h-screen bg-ink-50 pb-16 pt-[68px]">
      <div className="page grid items-start gap-8 pt-10 lg:grid-cols-[1fr_380px]">
        <div>
          <h1 className="text-5xl font-bold leading-[.95] sm:text-6xl">{from} to {to}</h1>
          <p className="mt-2 text-lg text-ink-600">{formatDateLong(flight.departureTime)}</p>

          <div className="panel mt-7 p-5 sm:p-8">
            <Route flight={flight} size="lg" />
            <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-ink-100 pt-6 sm:grid-cols-4">
              <Fact label="Flight" value={flight.flightNumber} />
              <Fact label="Aircraft" value={flight.airplaneDetails?.modelNumber ?? 'Not known yet'} />
              <Fact label="Gate" value={flight.boardingGate || 'Open later'} />
              <Fact label="Seats left" value={String(flight.totalSeats)} />
            </dl>
          </div>

          <ul className="mt-8 grid gap-6 sm:grid-cols-3">
            {RULES.map((rule) => (
              <li key={rule.title}>
                <h2 className="text-2xl font-bold leading-tight">{rule.title}</h2>
                <p className="mt-1 text-base text-ink-600">{rule.text}</p>
              </li>
            ))}
          </ul>
        </div>

        <aside className="overflow-hidden rounded-xl border border-ink-200 bg-white lg:sticky lg:top-[calc(var(--demo-bar,0px)+92px)]" aria-label="Book this flight">
          <CityPoster wide code={flight.arrivalAirportId} className="block h-56 w-full" />
          <div className="p-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-semibold">Seats</p>
                <p className="text-sm text-ink-600">Up to {MAX_SEATS} at once</p>
              </div>
              <Stepper value={Math.min(seats, Math.max(max, 1))} max={max} unit="seat" onChange={setSeats} />
            </div>
            <div className="mt-5 flex items-end justify-between border-t border-ink-100 pt-5">
              <p className="text-base text-ink-600">{seats} x {formatCurrency(flight.price)}</p>
              <p className="font-display text-5xl font-bold leading-none tabular-nums">{formatCurrency(flight.price * seats)}</p>
            </div>
            {error && <div className="mt-4"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}
            <button onClick={book} disabled={booking || cancelled || max < 1} className="btn-primary mt-5 min-h-[54px] w-full text-lg">
              {booking ? 'Holding your seats' : cancelled ? 'This flight is cancelled' : max < 1 ? 'Sold out' : 'Hold seats and pay'}
            </button>
            {!user && !cancelled && <p className="mt-3 text-center text-sm text-ink-600">No account? You can use the demo in the next step.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className="font-display text-2xl font-bold capitalize leading-tight">{value}</dd>
    </div>
  );
}
