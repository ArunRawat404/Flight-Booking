import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { Loader2, Printer } from 'lucide-react';
import { useRoute, useNavigate, matchRoute, signInPath } from '@/lib/router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { markStepDone } from '@/lib/demoSteps';
import { formatCurrency, formatDateLong } from '@/lib/format';
import { href } from '@/lib/links';
import type { Booking } from '@/types';
import { BoardingPass, bookingRef } from '@/components/BoardingPass';
import { EmptyState, ErrorBanner } from '@/components/Feedback';
import { HoldTimer } from '@/components/HoldTimer';
import { Route } from '@/components/Route';

type Stage = 'loading' | 'missing' | 'failed' | 'pay' | 'paying' | 'over' | 'cancelled' | 'paid';

function newIdempotencyKey(bookingId: number): string {
  return `web-${bookingId}-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
}

export function BookingPage() {
  const route = useRoute();
  const nav = useNavigate();
  const { user, loading: authLoading, isDemo } = useAuth();
  const id = Number(matchRoute('/booking/:id', route.path)?.id);

  const [booking, setBooking] = useState<Booking | null>(null);
  const [stage, setStage] = useState<Stage>('loading');
  const [error, setError] = useState('');
  // true only right after paying, a pass opened later does not need to be printed again
  const [justPaid, setJustPaid] = useState(false);
  // One key for all tries of this payment, so a repeated click or a lost reply never charges twice
  const key = useRef<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) return nav(signInPath());
    let current = true;
    key.current = null;
    api.getBookings().then((res) => {
      if (!current) return;
      if (!res.success) { setError(res.message); return setStage('failed'); }
      const found = res.data.find((b) => b.id === id);
      setBooking(found ?? null);
      setStage(!found ? 'missing' : found.status === 'booked' ? 'paid' : found.status === 'cancelled' ? 'cancelled' : 'pay');
    });
    return () => { current = false; };
  }, [id, user, authLoading, nav]);

  const onTimeUp = useCallback(() => setStage((s) => (s === 'pay' ? 'over' : s)), []);

  const pay = async (e: FormEvent) => {
    e.preventDefault();
    if (!booking || stage !== 'pay') return;
    key.current ??= newIdempotencyKey(booking.id);
    setError('');
    setStage('paying');
    const res = await api.makePayment(booking.id, booking.totalCost, key.current);
    if (!res.success) {
      setError(res.message);
      return setStage('pay');
    }
    setBooking({ ...booking, ...res.data, flight: booking.flight });
    if (res.data.status !== 'booked') return setStage('cancelled');
    markStepDone('book');
    setJustPaid(true);
    setStage('paid');
    window.scrollTo({ top: 0 });
  };

  const searchAgain = booking?.flight
    ? `/flights/${booking.flightId}?travelers=${booking.noOfSeats}`
    : '/search';

  if (stage === 'paid' && booking) {
    return (
      <div className="min-h-screen bg-lagoon-600 pb-20 pt-[68px]">
        <div className="page max-w-4xl pt-12">
          <div className="no-print mb-8 text-white">
            <h1 className="text-5xl font-bold leading-[.95] sm:text-6xl">{justPaid ? 'You are booked!' : 'Your boarding pass'}</h1>
            <p className="mt-2 text-lg text-lagoon-50">
              {justPaid ? (isDemo ? 'A real traveller gets this by email too.' : 'We sent it to your email too.') : booking.flight && formatDateLong(booking.flight.departureTime)}
            </p>
          </div>
          <div className={justPaid ? 'animate-print' : ''}><BoardingPass booking={booking} name={isDemo ? 'Demo traveller' : user?.email ?? ''} /></div>
          <div className="no-print mt-8 flex flex-wrap gap-3">
            <a href={href('/bookings')} className="btn bg-white text-lagoon-900 hover:bg-marigold-100">See my trips</a>
            <button onClick={() => window.print()} className="btn border border-white/60 text-white hover:bg-white/10"><Printer className="h-4 w-4" aria-hidden="true" /> Print</button>
          </div>
        </div>
      </div>
    );
  }

  if (stage !== 'pay' && stage !== 'paying') {
    return (
      <div className="page min-h-screen pt-[108px]">
        {stage === 'loading' && <div className="grid gap-8 lg:grid-cols-[1fr_400px]" aria-busy="true"><div className="skeleton h-96" /><div className="skeleton h-72" /></div>}
        {stage === 'missing' && <EmptyState isPage title="We can't find this booking" description="It is not in your account." action={<a href={href('/bookings')} className="btn-dark">See my trips</a>} />}
        {stage === 'failed' && <EmptyState isPage title="Your booking did not load" description={error} action={<button onClick={() => window.location.reload()} className="btn-dark">Try again</button>} />}
        {stage === 'over' && <EmptyState isPage title="Time is up" description="The seats were not paid in five minutes, so they are on sale again. You were not charged." action={<a href={href(searchAgain)} className="btn-primary">Try this flight again</a>} />}
        {stage === 'cancelled' && booking && <EmptyState isPage title={`Booking ${bookingRef(booking.id)} is cancelled`} description={booking.payment?.status === 'refunded' ? `${formatCurrency(booking.totalCost)} was refunded.` : 'You were not charged.'} action={<a href={href('/search')} className="btn-dark">Search flights</a>} />}
      </div>
    );
  }

  if (!booking) return null;
  const paying = stage === 'paying';

  return (
    <div className="min-h-screen bg-ink-50 pb-16 pt-[68px]">
      <div className="page grid items-start gap-8 pt-10 lg:grid-cols-[1fr_420px]">
        <form onSubmit={pay} className="panel p-5 sm:p-8">
          <h1 className="text-5xl font-bold leading-none">Pay for your seats</h1>
          <p className="mb-7 mt-2 text-ink-600">This is a demo. A test card is filled in and no money is taken, so never type a real card here.</p>
          {error && <div className="mb-5"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}
          <div className="grid gap-5 sm:grid-cols-2">
            <Field className="sm:col-span-2" label="Name on card" defaultValue="Demo Traveller" />
            <Field className="sm:col-span-2" label="Card number" defaultValue="4242 4242 4242 4242" inputMode="numeric" />
            <Field label="Expiry" defaultValue="12/30" inputMode="numeric" />
            <Field label="CVV" defaultValue="123" inputMode="numeric" maxLength={4} />
          </div>
          <button type="submit" disabled={paying} className="btn-primary mt-7 min-h-[56px] w-full text-xl">
            {paying ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Paying</> : `Pay ${formatCurrency(booking.totalCost)}`}
          </button>
        </form>

        <div className="grid gap-4 max-lg:order-first">
          <HoldTimer since={booking.createdAt} onEnd={onTimeUp} />
          <div className="panel p-5 sm:p-6">
            {booking.flight && (
              <>
                <p className="mb-4 text-base text-ink-600"><b className="font-semibold text-ink-900">{booking.flight.flightNumber}</b>, {formatDateLong(booking.flight.departureTime)}</p>
                <Route flight={booking.flight} />
              </>
            )}
            <div className="mt-5 flex items-end justify-between border-t border-ink-100 pt-5">
              <p className="text-base text-ink-600">{booking.noOfSeats} {booking.noOfSeats === 1 ? 'seat' : 'seats'}</p>
              <p className="font-display text-4xl font-bold leading-none tabular-nums">{formatCurrency(booking.totalCost)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, className = '', ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} required autoComplete="off" className="input text-lg tabular-nums" {...input} />
    </div>
  );
}
