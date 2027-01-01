import { useEffect, useState } from 'react';
import { ArrowLeft, Plane, Clock, Tag, Users, Building2, ArrowRight, AlertCircle, Calendar } from 'lucide-react';
import { useRoute, useNavigate, matchRoute, signInPath } from '@/lib/router';
import { api } from '@/lib/api';
import type { Flight } from '@/types';
import { formatTime, formatDuration, durationMinutes, formatCurrency, formatDateLong } from '@/lib/format';
import { ErrorBanner, EmptyState } from '@/components/Feedback';
import { useAuth } from '@/lib/auth';

const MAX_SEATS = 9;

export function FlightDetailPage() {
  const route = useRoute();
  const nav = useNavigate();
  const { user } = useAuth();
  const params = matchRoute('/flights/:id', route.path);
  const id = Number(params?.id ?? '0');
  const travelers = Number(route.query.get('travelers') ?? '1');
  const [flight, setFlight] = useState<Flight | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [seats, setSeats] = useState(travelers);
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api.getFlight(id).then((res) => {
      setLoading(false);
      if (res.success) {
        setFlight(res.data);
        setLoadFailed(false);
        setError('');
      } else {
        setFlight(null);
        setLoadFailed(true);
        setError(res.message);
      }
    });
  }, [id]);

  const book = async () => {
    if (!user) {
      nav(signInPath());
      return;
    }
    if (!flight) return;
    setBooking(true);
    const res = await api.createBooking(flight.id, seats);
    setBooking(false);
    if (res.success) {
      nav(`/booking/${res.data.id}`);
    } else {
      setError(res.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-sky-50 pt-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="card p-8 animate-pulse">
          <div className="skeleton h-8 w-48 mb-6" />
          <div className="skeleton h-40 w-full mb-6" />
          <div className="skeleton h-32 w-full" />
        </div>
      </div>
    );
  }

  if (loadFailed || !flight) {
    return (
      <div className="min-h-screen bg-sky-50 pt-20 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {error && <ErrorBanner message={error} />}
        <EmptyState
          icon={<AlertCircle className="w-7 h-7" />}
          title="Flight not found"
          description={error || "This flight may no longer be available."}
          action={<button onClick={() => nav('/search')} className="btn-primary">Back to search</button>}
        />
      </div>
    );
  }

  const dur = durationMinutes(flight.departureTime, flight.arrivalTime);
  const total = flight.price * seats;
  const depCity = flight.departureAirport?.city?.name ?? flight.departureAirportId;
  const arrCity = flight.arrivalAirport?.city?.name ?? flight.arrivalAirportId;
  const airplaneModel = flight.airplaneDetails?.modelNumber ?? 'Aircraft details unavailable';
  const capacity = flight.airplaneDetails?.capacity;

  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button onClick={() => nav('/search')} className="flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-800 mb-5 transition">
          <ArrowLeft className="w-4 h-4" /> Back to results
        </button>

        {error && <div className="mb-5"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}

        <div className="card p-6 sm:p-8 animate-fade-up">
          <div className="flex items-center gap-3 mb-6">
            <div className="grid place-items-center w-12 h-12 rounded-xl bg-sky-50 text-sky-600">
              <Plane className="w-6 h-6 -rotate-45" />
            </div>
            <div>
              <h1 className="font-display font-bold text-xl text-ink-900">{flight.flightNumber}</h1>
              <p className="text-sm text-ink-400">
                {airplaneModel}{capacity !== undefined ? ` · ${capacity} seats capacity` : ''}
              </p>
            </div>
          </div>

          {/* Route timeline */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-4 py-6 border-y border-ink-100">
            <div>
              <p className="text-3xl font-display font-bold text-ink-900">{formatTime(flight.departureTime)}</p>
              <p className="text-lg font-semibold text-ink-700 mt-1">{flight.departureAirportId}</p>
              <p className="text-sm text-ink-500">{flight.departureAirport?.name ?? ''}</p>
              <p className="text-xs text-ink-400 mt-0.5">{depCity}</p>
              <p className="text-xs text-ink-400 mt-2 flex items-center gap-1"><Calendar className="w-3 h-3" /> {formatDateLong(flight.departureTime)}</p>
            </div>
            <div className="flex flex-col items-center pt-2 px-2">
              <p className="text-xs font-medium text-ink-500 flex items-center gap-1 mb-2"><Clock className="w-3.5 h-3.5" /> {formatDuration(dur)}</p>
              <div className="flex items-center gap-1 w-32">
                <div className="w-2.5 h-2.5 rounded-full bg-sky-500" />
                <div className="h-px flex-1 bg-ink-200 border-dashed" />
                <Plane className="w-5 h-5 text-sky-500 -rotate-45" />
                <div className="h-px flex-1 bg-ink-200" />
                <div className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              </div>
              <p className="text-xs text-ink-400 mt-2">Direct</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-display font-bold text-ink-900">{formatTime(flight.arrivalTime)}</p>
              <p className="text-lg font-semibold text-ink-700 mt-1">{flight.arrivalAirportId}</p>
              <p className="text-sm text-ink-500">{flight.arrivalAirport?.name ?? ''}</p>
              <p className="text-xs text-ink-400 mt-0.5">{arrCity}</p>
              <p className="text-xs text-ink-400 mt-2 flex items-center justify-end gap-1"><Calendar className="w-3 h-3" /> {formatDateLong(flight.arrivalTime)}</p>
            </div>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6">
            <Detail icon={<Tag className="w-4 h-4" />} label="Boarding gate" value={flight.boardingGate || '—'} />
            <Detail icon={<Users className="w-4 h-4" />} label="Seats left" value={String(flight.totalSeats)} />
            <Detail icon={<Building2 className="w-4 h-4" />} label="Aircraft" value={flight.airplaneDetails?.modelNumber ?? '—'} />
            <Detail icon={<Plane className="w-4 h-4" />} label="Flight no." value={flight.flightNumber} />
          </div>
        </div>

        {/* Booking box */}
        <div className="card p-6 sm:p-8 mt-5 animate-fade-up" style={{ animationDelay: '80ms' }}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <h2 className="font-display font-semibold text-lg text-ink-900 mb-3">How many seats?</h2>
              <div className="inline-flex items-center rounded-xl bg-sky-50 px-1.5 py-1.5">
                <button onClick={() => setSeats((s) => Math.max(1, s - 1))} className="grid place-items-center w-9 h-9 rounded-lg bg-white text-ink-600 hover:bg-sky-100 transition font-bold shadow-sm">−</button>
                <span className="w-12 text-center font-display font-bold text-lg text-ink-900">{seats}</span>
                <button onClick={() => setSeats((s) => Math.min(flight.totalSeats, MAX_SEATS, s + 1))} className="grid place-items-center w-9 h-9 rounded-lg bg-white text-ink-600 hover:bg-sky-100 transition font-bold shadow-sm">+</button>
              </div>
              <p className="text-xs text-ink-400 mt-2">{flight.totalSeats} seats available on this flight</p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-ink-400">Total for {seats} {seats === 1 ? 'traveler' : 'travelers'}</p>
              <p className="text-3xl font-display font-bold text-sky-600">{formatCurrency(total)}</p>
              <p className="text-xs text-ink-400">{formatCurrency(flight.price)} per traveler</p>
            </div>
          </div>

          <button
            onClick={book}
            disabled={booking || seats > flight.totalSeats || flight.status === 'cancelled'}
            className="btn-primary w-full mt-6 text-base py-3"
          >
            {booking ? 'Reserving your seats…' : (<>Continue to payment <ArrowRight className="w-5 h-5" /></>)}
          </button>
          {flight.status === 'cancelled' && <p className="text-center text-sm text-danger-600 mt-3">This flight is cancelled.</p>}
          {!user && <p className="text-center text-xs text-ink-400 mt-3">You can continue with the demo account, no sign up needed.</p>}
          {seats > flight.totalSeats && <p className="text-center text-xs text-danger-600 mt-3">Not enough seats available.</p>}
        </div>
      </div>
    </div>
  );
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs text-ink-400 mb-1">{icon}{label}</p>
      <p className="font-semibold text-ink-800">{value}</p>
    </div>
  );
}
