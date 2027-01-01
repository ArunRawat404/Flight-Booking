import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plane, Clock, Tag, ShieldCheck, CreditCard, CheckCircle2, AlertCircle, Loader2, Sparkles, Calendar } from 'lucide-react';
import { useRoute, useNavigate, matchRoute } from '@/lib/router';
import { api } from '@/lib/api';
import type { Booking, BookingStatus } from '@/types';
import { formatTime, formatDate, formatDuration, durationMinutes, formatCurrency, formatDateLong } from '@/lib/format';
import { ErrorBanner, EmptyState } from '@/components/Feedback';
import { useAuth } from '@/lib/auth';
import { isDemoMode } from '@/lib/api';
import { markStepDone } from '@/lib/demoSteps';

type Stage = 'loading' | 'pay' | 'processing' | 'success' | 'unavailable' | 'error' | 'outcome';

/** Human wording for the non-booked statuses Booking service can return. */
const STATUS_LABEL: Record<BookingStatus, string> = {
  booked: 'Booked',
  initiated: 'Initiated',
  pending: 'Pending',
  cancelled: 'Cancelled',
};

function newIdempotencyKey(bookingId: number): string {
  const unique =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `kh-${bookingId}-${unique}`;
}

export function BookingPage() {
  const route = useRoute();
  const nav = useNavigate();
  const { user, isDemo } = useAuth();
  const params = matchRoute('/booking/:id', route.path);
  const id = Number(params?.id ?? '0');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState<{ status: BookingStatus; message: string } | null>(null);
  // demo visitors should not have to think of a card, and should never type a real one
  const prefill = isDemo || isDemoMode();
  const [cardName, setCardName] = useState(prefill ? 'Demo User' : '');
  const [cardNumber, setCardNumber] = useState(prefill ? '4242 4242 4242 4242' : '');
  const [expiry, setExpiry] = useState(prefill ? '12/30' : '');
  const [cvv, setCvv] = useState(prefill ? '123' : '');

  const idempotencyKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user) {
      nav('/signin');
      return;
    }
    if (!id) return;
    // New booking id ⇒ new payment attempt.
    idempotencyKeyRef.current = null;
    api.getBookings().then((res) => {
      if (res.success) {
        const b = res.data.find((x) => x.id === id);
        if (b) {
          setBooking(b);
          if (b.status === 'cancelled') {
            setOutcome({ status: b.status, message: 'This booking is cancelled and its seats are released. You can book the flight again.' });
            setStage('outcome');
          } else {
            setStage(b.status === 'booked' ? 'success' : 'pay');
          }
        } else {
          setBooking(null);
          setError('');
          setStage('unavailable');
        }
      } else {
        setBooking(null);
        setError(res.message);
        setStage('error');
      }
    });
  }, [id, user, nav]);

  const pay = async () => {
    if (!booking || !user) return;
    // Second guard against a double-submit: the Pay button is disabled while
    // processing, but a stray form submit must not start a second request.
    if (stage === 'processing') return;

    const submittedId = booking.id;
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = newIdempotencyKey(submittedId);
    }
    const idempotencyKey = idempotencyKeyRef.current;

    setError('');
    setStage('processing');
    const res = await api.makePayment(submittedId, booking.totalCost, idempotencyKey);

    if (!res.success) {
      setError(res.message);
      setStage('pay');
      return;
    }

    const paid = res.data as Booking | undefined;
    if (!paid || paid.id !== submittedId) {
      setError(
        `The payment response did not describe booking #${submittedId}, so it cannot be confirmed. Check "My trips" before trying again.`,
      );
      setStage('pay');
      return;
    }

    setBooking(paid);
    if (paid.status !== 'booked') {
      setOutcome({ status: paid.status, message: res.message });
      setStage('outcome');
      return;
    }

    idempotencyKeyRef.current = null;
    markStepDone('book');
    setStage('success');
  };

  if (stage === 'loading') {
    return (
      <div className="min-h-screen bg-sky-50 pt-20 max-w-2xl mx-auto px-4 py-12">
        <div className="card p-8 animate-pulse">
          <div className="skeleton h-8 w-40 mb-6" />
          <div className="skeleton h-32 w-full mb-6" />
          <div className="skeleton h-24 w-full" />
        </div>
      </div>
    );
  }

  if (stage === 'unavailable') {
    return (
      <div className="min-h-screen bg-sky-50 pt-20 max-w-2xl mx-auto px-4 py-12">
        <EmptyState
          icon={<AlertCircle className="w-7 h-7" />}
          title="Booking unavailable"
          description="This booking is not available on your account. It may have been removed, or it belongs to a different account."
          action={<button onClick={() => nav('/bookings')} className="btn-primary">View my trips</button>}
        />
      </div>
    );
  }

  // The bookings request itself failed, so whether the booking exists is unknown.
  if (stage === 'error') {
    return (
      <div className="min-h-screen bg-sky-50 pt-20 max-w-2xl mx-auto px-4 py-12">
        {error && <ErrorBanner message={error} />}
        <EmptyState
          icon={<AlertCircle className="w-7 h-7" />}
          title="Couldn't load this booking"
          description={error || 'The booking could not be loaded.'}
          action={<button onClick={() => nav('/search')} className="btn-primary">Search flights</button>}
        />
      </div>
    );
  }

  if (stage === 'success' && booking && booking.status === 'booked') {
    return <SuccessScreen booking={booking} isDemo={isDemo} onContinue={() => nav('/bookings')} />;
  }

  if (stage === 'outcome' && booking && outcome) {
    return (
      <OutcomeScreen
        booking={booking}
        status={outcome.status}
        message={outcome.message}
        onViewTrips={() => nav('/bookings')}
        onSearch={() => nav('/search')}
      />
    );
  }

  if (!booking) return null;
  const flight = booking.flight;
  const dur = flight ? durationMinutes(flight.departureTime, flight.arrivalTime) : 0;

  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button onClick={() => nav('/search')} className="flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-800 mb-5 transition">
          <ArrowLeft className="w-4 h-4" /> Back to search
        </button>

        {error && <div className="mb-5"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}

        <h1 className="font-display font-bold text-2xl text-ink-900 mb-1">Review & pay</h1>
        <p className="text-sm text-ink-500 mb-6">Confirm your trip details and complete payment to finalize your booking.</p>

        {/* Trip summary */}
        <div className="card p-6 mb-5 animate-fade-up">
          <div className="flex items-center justify-between mb-4">
            <span className="badge bg-gold-100 text-gold-700">
              <Clock className="w-3 h-3" /> Pending payment
            </span>
            <p className="text-xs text-ink-400">Booking #{booking.id}</p>
          </div>

          {flight && (
            <>
              <div className="flex items-center gap-3 mb-5">
                <div className="grid place-items-center w-10 h-10 rounded-xl bg-sky-50 text-sky-600">
                  <Plane className="w-5 h-5 -rotate-45" />
                </div>
                <div>
                  <p className="font-semibold text-ink-900">{flight.flightNumber}</p>
                  <p className="text-xs text-ink-400">{flight.airplaneDetails?.modelNumber}</p>
                </div>
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-4 border-y border-ink-100">
                <div>
                  <p className="text-2xl font-display font-bold text-ink-900">{formatTime(flight.departureTime)}</p>
                  <p className="text-sm font-semibold text-ink-600">{flight.departureAirportId}</p>
                  <p className="text-xs text-ink-400">{flight.departureAirport?.city?.name}</p>
                </div>
                <div className="flex flex-col items-center">
                  <p className="text-xs text-ink-400 mb-1 flex items-center gap-1"><Clock className="w-3 h-3" />{formatDuration(dur)}</p>
                  <Plane className="w-5 h-5 text-sky-500 -rotate-45" />
                </div>
                <div className="text-right">
                  <p className="text-2xl font-display font-bold text-ink-900">{formatTime(flight.arrivalTime)}</p>
                  <p className="text-sm font-semibold text-ink-600">{flight.arrivalAirportId}</p>
                  <p className="text-xs text-ink-400">{flight.arrivalAirport?.city?.name}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 text-xs text-ink-500">
                <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {formatDate(flight.departureTime)}</span>
                <span className="flex items-center gap-1.5"><Tag className="w-3.5 h-3.5" /> Gate {flight.boardingGate || '—'}</span>
                <span className="flex items-center gap-1.5"><Plane className="w-3.5 h-3.5" /> {booking.noOfSeats} {booking.noOfSeats === 1 ? 'seat' : 'seats'}</span>
              </div>
            </>
          )}

          <div className="mt-5 pt-5 border-t border-ink-100 flex items-center justify-between">
            <span className="text-sm text-ink-600">Total amount</span>
            <span className="text-2xl font-display font-bold text-sky-600">{formatCurrency(booking.totalCost)}</span>
          </div>
        </div>

        {/* Payment form */}
        <div className="card p-6 animate-fade-up" style={{ animationDelay: '80ms' }}>
          <div className="flex items-center gap-2 mb-5">
            <ShieldCheck className="w-5 h-5 text-success-600" />
            <h2 className="font-display font-semibold text-lg text-ink-900">Secure payment</h2>
          </div>

          {prefill && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-gold-50 border border-gold-100 px-4 py-3 text-sm text-gold-800">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <p>This is a demo, no real money is used. A test card is filled in, just click Pay.</p>
            </div>
          )}

          <form onSubmit={(e) => { e.preventDefault(); pay(); }} className="space-y-4">
            <div>
              <label className="label">Cardholder name</label>
              <input value={cardName} onChange={(e) => setCardName(e.target.value)} placeholder="John Doe" className="input" required />
            </div>
            <div>
              <label className="label">Card number</label>
              <div className="relative">
                <CreditCard className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-300" />
                <input
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="4242 4242 4242 4242"
                  className="input pl-11"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Expiry</label>
                <input value={expiry} onChange={(e) => setExpiry(e.target.value)} placeholder="MM/YY" className="input" required />
              </div>
              <div>
                <label className="label">CVV</label>
                <input value={cvv} onChange={(e) => setCvv(e.target.value)} placeholder="123" className="input" required />
              </div>
            </div>

            <button type="submit" disabled={stage === 'processing'} className="btn-primary w-full text-base py-3">
              {stage === 'processing' ? (<><Loader2 className="w-5 h-5 animate-spin" /> Processing payment…</>) : (<>Pay {formatCurrency(booking.totalCost)}</>)}
            </button>
          </form>
          <p className="text-xs text-ink-400 text-center mt-3 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" /> Payments are processed securely
          </p>
        </div>
      </div>
    </div>
  );
}

function OutcomeScreen({
  booking,
  status,
  message,
  onViewTrips,
  onSearch,
}: {
  booking: Booking;
  status: BookingStatus;
  message: string;
  onViewTrips: () => void;
  onSearch: () => void;
}) {
  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="card p-8 text-center animate-scale-in">
          <div className="grid place-items-center w-16 h-16 rounded-full bg-gold-100 text-gold-700 mx-auto mb-5">
            <AlertCircle className="w-9 h-9" />
          </div>
          <h1 className="font-display font-bold text-2xl text-ink-900">
            {status === 'cancelled' ? 'Booking cancelled' : 'Payment not confirmed'}
          </h1>

          <div className="mt-6 rounded-xl bg-sky-50 p-5 text-left">
            <div className="flex items-center justify-between mb-3">
              <span className="badge bg-gold-100 text-gold-700">
                <Clock className="w-3 h-3" /> {STATUS_LABEL[status] ?? status}
              </span>
              <p className="text-xs text-ink-400">Booking #{booking.id}</p>
            </div>
            <p className="text-sm text-ink-600">{message}</p>
            <div className="mt-3 pt-3 border-t border-sky-100 flex justify-between text-sm">
              <span className="text-ink-500">{booking.noOfSeats} {booking.noOfSeats === 1 ? 'seat' : 'seats'}</span>
              <span className="text-ink-500">{formatCurrency(booking.totalCost)}</span>
            </div>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={onSearch} className="btn-primary">Search flights</button>
            <button onClick={onViewTrips} className="btn-outline">View my trips</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SuccessScreen({ booking, isDemo, onContinue }: { booking: Booking; isDemo: boolean; onContinue: () => void }) {
  const flight = booking.flight;
  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="card p-8 text-center animate-scale-in">
          <div className="grid place-items-center w-16 h-16 rounded-full bg-success-100 text-success-600 mx-auto mb-5">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="font-display font-bold text-2xl text-ink-900">Booking confirmed!</h1>
          <p className="text-sm text-ink-500 mt-2">Your flight is booked and your seats are reserved. {isDemo ? 'A real user also gets an email now.' : 'A confirmation has been sent.'}</p>

          <div className="mt-6 rounded-xl bg-sky-50 p-5 text-left">
            <div className="flex items-center justify-between mb-3">
              <span className="badge bg-success-100 text-success-700"><CheckCircle2 className="w-3 h-3" /> Confirmed</span>
              <p className="text-xs text-ink-400">Booking #{booking.id}</p>
            </div>
            {flight && (
              <div className="flex items-center gap-3">
                <Plane className="w-5 h-5 text-sky-600 -rotate-45" />
                <div className="flex-1">
                  <p className="font-semibold text-ink-900">{flight.flightNumber} · {flight.departureAirportId} → {flight.arrivalAirportId}</p>
                  <p className="text-xs text-ink-400">{formatDateLong(flight.departureTime)} · {formatTime(flight.departureTime)}</p>
                </div>
                <p className="font-display font-bold text-sky-600">{formatCurrency(booking.totalCost)}</p>
              </div>
            )}
            <div className="mt-3 pt-3 border-t border-sky-100 flex justify-between text-sm">
              <span className="text-ink-500">{booking.noOfSeats} {booking.noOfSeats === 1 ? 'seat' : 'seats'}</span>
              <span className="text-ink-500">{flight ? `Gate ${flight.boardingGate || '—'}` : ''}</span>
            </div>
          </div>

          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={onContinue} className="btn-primary">View my trips</button>
            <button onClick={() => { window.location.hash = '/search'; }} className="btn-outline">Book another flight</button>
          </div>
        </div>
      </div>
    </div>
  );
}
