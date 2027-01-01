import { useEffect, useState } from 'react';
import { Ticket, Plane, ArrowRight, Clock, Tag, Users, AlertCircle } from 'lucide-react';
import { useNavigate } from '@/lib/router';
import { api } from '@/lib/api';
import { markStepDone } from '@/lib/demoSteps';
import type { Booking } from '@/types';
import { useAuth } from '@/lib/auth';
import { formatTime, formatDuration, durationMinutes, formatCurrency, formatDateLong, bookingStatusColor } from '@/lib/format';
import { ErrorBanner, EmptyState } from '@/components/Feedback';

function hasLeft(booking: Booking): boolean {
  return Boolean(booking.flight) && new Date(booking.flight!.departureTime) <= new Date();
}

export function BookingsPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      nav('/signin');
      return;
    }
    api.getBookings().then((res) => {
      setLoading(false);
      if (res.success) {
        setError('');
        setBookings(res.data);
      } else {
        setBookings([]);
        setError(res.message);
      }
    });
  }, [user, nav]);

  if (!user) return null;

  const cancel = async (id: number): Promise<string | null> => {
    const res = await api.cancelBooking(id);
    if (!res.success) return res.message;
    markStepDone('cancel');
    setBookings((all) => all.map((b) => (b.id === id ? { ...b, status: res.data.status, payment: b.payment && { status: 'refunded' } } : b)));
    return null;
  };

  const active = bookings.filter((b) => b.status !== 'cancelled' && !hasLeft(b));
  const past = bookings.filter((b) => b.status === 'cancelled' || hasLeft(b));

  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="font-display font-bold text-2xl text-ink-900 mb-1">My Trips</h1>
        <p className="text-sm text-ink-500 mb-6">Manage and review all your flight bookings.</p>

        {error && <div className="mb-5"><ErrorBanner message={error} /></div>}

        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="card p-6 animate-pulse">
                <div className="skeleton h-6 w-32 mb-4" />
                <div className="skeleton h-20 w-full" />
              </div>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<AlertCircle className="w-7 h-7" />}
            title="Couldn't load your trips"
            description={error}
            action={<button onClick={() => nav('/search')} className="btn-primary">Search flights</button>}
          />
        ) : bookings.length === 0 ? (
          <EmptyState
            icon={<Ticket className="w-7 h-7" />}
            title="No trips yet"
            description="When you book a flight, it'll show up here so you can review and manage it."
            action={<button onClick={() => nav('/search')} className="btn-primary">Search flights</button>}
          />
        ) : (
          <div className="space-y-8">
            {active.length > 0 && (
              <section>
                <h2 className="font-display font-semibold text-lg text-ink-800 mb-3">Upcoming</h2>
                <div className="space-y-4">
                  {active.map((b) => <BookingCard key={b.id} booking={b} onView={() => nav(`/booking/${b.id}`)} onCancel={() => cancel(b.id)} />)}
                </div>
              </section>
            )}
            {past.length > 0 && (
              <section>
                <h2 className="font-display font-semibold text-lg text-ink-800 mb-3">Past</h2>
                <div className="space-y-4">
                  {past.map((b) => <BookingCard key={b.id} booking={b} onView={() => nav(`/booking/${b.id}`)} />)}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface BookingCardProps {
  booking: Booking;
  onView: () => void;
  /** Resolves with the error message, or null when it worked. Not given when it cannot be cancelled. */
  onCancel?: () => Promise<string | null>;
}

function BookingCard({ booking, onView, onCancel }: BookingCardProps) {
  const flight = booking.flight;
  const status = bookingStatusColor(booking.status);
  const refunded = booking.payment?.status === 'refunded';
  const dur = flight ? durationMinutes(flight.departureTime, flight.arrivalTime) : 0;

  return (
    <div className="card p-5 hover:shadow-md transition-shadow animate-fade-up">
      <div className="flex items-center justify-between mb-4">
        <span className={`badge ${status.bg} ${status.text}`}>{status.label}</span>
        <p className="text-xs text-ink-400">Booking #{booking.id}</p>
      </div>

      {flight ? (
        <>
          <div className="flex items-center gap-3 mb-4">
            <div className="grid place-items-center w-10 h-10 rounded-xl bg-sky-50 text-sky-600">
              <Plane className="w-5 h-5 -rotate-45" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-ink-900">{flight.flightNumber}</p>
              <p className="text-xs text-ink-400">{formatDateLong(flight.departureTime)}</p>
            </div>
            <div className="text-right">
              <p className={`font-display font-bold text-lg ${refunded ? 'text-ink-400 line-through' : 'text-sky-600'}`}>{formatCurrency(booking.totalCost)}</p>
              {refunded && <p className="text-xs font-semibold text-success-600">Refunded</p>}
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-4 border-y border-ink-100">
            <div>
              <p className="text-xl font-display font-bold text-ink-900">{formatTime(flight.departureTime)}</p>
              <p className="text-sm font-semibold text-ink-600">{flight.departureAirportId}</p>
              <p className="text-xs text-ink-400">{flight.departureAirport?.city?.name}</p>
            </div>
            <div className="flex flex-col items-center">
              <p className="text-xs text-ink-400 mb-1">{formatDuration(dur)}</p>
              <Plane className="w-4 h-4 text-sky-500 -rotate-45" />
            </div>
            <div className="text-right">
              <p className="text-xl font-display font-bold text-ink-900">{formatTime(flight.arrivalTime)}</p>
              <p className="text-sm font-semibold text-ink-600">{flight.arrivalAirportId}</p>
              <p className="text-xs text-ink-400">{flight.arrivalAirport?.city?.name}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-xs text-ink-500">
            <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> {booking.noOfSeats} {booking.noOfSeats === 1 ? 'seat' : 'seats'}</span>
            <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> Gate {flight.boardingGate || '—'}</span>
            {flight.status === 'cancelled' && (
              <span className="text-danger-600 font-medium">This flight was cancelled by the airline</span>
            )}
            {booking.status === 'initiated' && (
              <span className="flex items-center gap-1.5 text-gold-700 font-medium"><Clock className="w-3.5 h-3.5" /> Complete payment to confirm</span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            {onCancel && <CancelButton paid={booking.status === 'booked'} onCancel={onCancel} />}
            <button onClick={onView} className="btn-outline text-sm">
              {booking.status === 'initiated' ? 'Complete payment' : 'View details'} <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </>
      ) : (
        <div className="py-4 text-center text-ink-400 text-sm">
          <p>Flight #{booking.flightId}</p>
          <button onClick={onView} className="btn-outline text-sm mt-3">View details</button>
        </div>
      )}
    </div>
  );
}

function CancelButton({ paid, onCancel }: { paid: boolean; onCancel: () => Promise<string | null> }) {
  const [confirming, setConfirming] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setCancelling(true);
    const message = await onCancel();
    // when it works this card moves to the past trips, so only an error is left to show
    if (message) {
      setError(message);
      setCancelling(false);
      setConfirming(false);
    }
  };

  if (!confirming) {
    return (
      <>
        {error && <p className="text-xs text-danger-600">{error}</p>}
        <button onClick={() => { setError(''); setConfirming(true); }} className="text-sm font-medium text-danger-600 hover:underline">
          Cancel booking
        </button>
      </>
    );
  }

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-ink-600">{paid ? 'Cancel and get a refund?' : 'Cancel this booking?'}</span>
      <button onClick={confirm} disabled={cancelling} className="font-semibold text-danger-600 hover:underline disabled:opacity-60">
        {cancelling ? 'Cancelling…' : 'Yes, cancel'}
      </button>
      <button onClick={() => setConfirming(false)} disabled={cancelling} className="font-medium text-ink-500 hover:underline">
        Keep it
      </button>
    </div>
  );
}
