import { useEffect, useState } from 'react';
import { ArrowLeft, Plane, Clock, Tag, ShieldCheck, CreditCard, CheckCircle2, AlertCircle, Loader2, Sparkles, Calendar } from 'lucide-react';
import { useRoute, useNavigate, matchRoute } from '@/lib/router';
import { api } from '@/lib/api';
import type { Booking } from '@/types';
import { formatTime, formatDate, formatDuration, durationMinutes, formatCurrency, formatDateLong } from '@/lib/format';
import { ErrorBanner, EmptyState } from '@/components/Feedback';
import { useAuth } from '@/lib/auth';
import { isDemoMode } from '@/lib/api';

type Stage = 'loading' | 'pay' | 'processing' | 'success' | 'error';

export function BookingPage() {
  const route = useRoute();
  const nav = useNavigate();
  const { user } = useAuth();
  const params = matchRoute('/booking/:id', route.path);
  const id = Number(params?.id ?? '0');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

  useEffect(() => {
    if (!user) {
      nav('/signin');
      return;
    }
    if (!id) return;
    api.getBookings(user.id).then((res) => {
      if (res.success) {
        const b = res.data.find((x) => x.id === id);
        if (b) {
          setBooking(b);
          setStage(b.status === 'booked' ? 'success' : 'pay');
        } else {
          setError('Booking not found.');
          setStage('error');
        }
      } else {
        setError(res.message);
        setStage('error');
      }
    });
  }, [id, user, nav]);

  const pay = async () => {
    if (!booking || !user) return;
    setStage('processing');
    const res = await api.makePayment(booking.id, booking.totalCost, user.id);
    if (res.success) {
      setBooking(res.data);
      setStage('success');
    } else {
      setError(res.message);
      setStage('pay');
    }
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

  if (stage === 'error') {
    return (
      <div className="min-h-screen bg-sky-50 pt-20 max-w-2xl mx-auto px-4 py-12">
        {error && <ErrorBanner message={error} />}
        <EmptyState icon={<AlertCircle className="w-7 h-7" />} title="Booking unavailable" description={error} action={<button onClick={() => nav('/search')} className="btn-primary">Search flights</button>} />
      </div>
    );
  }

  if (stage === 'success' && booking) {
    return <SuccessScreen booking={booking} onContinue={() => nav('/bookings')} />;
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

          {isDemoMode() && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-gold-50 border border-gold-100 px-4 py-3 text-sm text-gold-800">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <p>Demo mode — no real card needed. Just click "Pay {formatCurrency(booking.totalCost)}" to confirm.</p>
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

function SuccessScreen({ booking, onContinue }: { booking: Booking; onContinue: () => void }) {
  const flight = booking.flight;
  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="card p-8 text-center animate-scale-in">
          <div className="grid place-items-center w-16 h-16 rounded-full bg-success-100 text-success-600 mx-auto mb-5">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <h1 className="font-display font-bold text-2xl text-ink-900">Booking confirmed!</h1>
          <p className="text-sm text-ink-500 mt-2">Your flight is booked and your seats are reserved. A confirmation has been sent.</p>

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
