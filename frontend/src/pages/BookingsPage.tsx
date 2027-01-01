import { useEffect, useState } from 'react';
import { useNavigate, signInPath } from '@/lib/router';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { markStepDone } from '@/lib/demoSteps';
import { formatCurrency, formatDateLong } from '@/lib/format';
import { href } from '@/lib/links';
import type { Booking } from '@/types';
import { bookingRef } from '@/components/BoardingPass';
import { EmptyState, ErrorBanner } from '@/components/Feedback';
import { FlightCardSkeleton } from '@/components/FlightCard';
import { Route } from '@/components/Route';

const hasLeft = (booking: Booking) => Boolean(booking.flight) && new Date(booking.flight!.departureTime) <= new Date();

/** "in 3 days", "in 5 hours" */
function leavesIn(iso: string): string {
  const hours = Math.round((new Date(iso).getTime() - Date.now()) / 3600000);
  if (hours < 1) return 'in less than an hour';
  if (hours < 24) return `in ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const days = Math.round(hours / 24);
  return `in ${days} ${days === 1 ? 'day' : 'days'}`;
}

export function BookingsPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return nav(signInPath());
    let current = true;
    api.getBookings().then((res) => {
      if (!current) return;
      if (res.success) setBookings(res.data);
      else { setBookings([]); setError(res.message); }
    });
    return () => { current = false; };
  }, [user, nav]);

  const cancel = async (id: number): Promise<string | null> => {
    const res = await api.cancelBooking(id);
    if (!res.success) return res.message;
    markStepDone('cancel');
    setBookings((all) => (all ?? []).map((b) => (b.id === id ? { ...b, status: res.data.status, payment: b.payment && { status: 'refunded' } } : b)));
    return null;
  };

  if (!user) return null;
  const active = (bookings ?? []).filter((b) => b.status !== 'cancelled' && !hasLeft(b))
    .sort((a, b) => (a.flight?.departureTime ?? '').localeCompare(b.flight?.departureTime ?? ''));
  const past = (bookings ?? []).filter((b) => b.status === 'cancelled' || hasLeft(b));

  return (
    <div className="min-h-screen bg-ink-50 pb-20 pt-[68px]">
      <div className="bg-marigold-400">
        <div className="page py-10"><h1 className="text-5xl font-bold leading-none sm:text-6xl">My trips</h1></div>
      </div>
      <div className="page pt-8">
        {error && <ErrorBanner message={error} />}
        {bookings === null && <div className="grid gap-4"><FlightCardSkeleton /><FlightCardSkeleton /></div>}
        {bookings?.length === 0 && !error && (
          <EmptyState title="No trips yet" description="When you book a flight, its boarding pass is here." action={<a href={href('/search')} className="btn-primary">Search flights</a>} />
        )}
        {active.length > 0 && (
          <section aria-labelledby="upcoming">
            <h2 id="upcoming" className="mb-4 text-3xl font-bold">Upcoming</h2>
            <div className="grid gap-4">{active.map((b) => <TripCard key={b.id} booking={b} onCancel={() => cancel(b.id)} />)}</div>
          </section>
        )}
        {past.length > 0 && (
          <section aria-labelledby="past" className="mt-12">
            <h2 id="past" className="mb-4 text-3xl font-bold">Past</h2>
            <div className="grid gap-4">{past.map((b) => <TripCard key={b.id} booking={b} />)}</div>
          </section>
        )}
      </div>
    </div>
  );
}

const STATUS: Record<Booking['status'], { label: string; style: string }> = {
  booked: { label: 'Confirmed', style: 'bg-success-100 text-success-700' },
  initiated: { label: 'Waiting for payment', style: 'bg-marigold-200 text-ink-950' },
  pending: { label: 'Pending', style: 'bg-marigold-200 text-ink-950' },
  cancelled: { label: 'Cancelled', style: 'bg-danger-100 text-danger-700' },
};

function TripCard({ booking, onCancel }: {
  booking: Booking;
  /** Resolves with the error message, or null when it worked. Not given when it cannot be cancelled. */
  onCancel?: () => Promise<string | null>;
}) {
  const { flight } = booking;
  const status = STATUS[booking.status];
  const refunded = booking.payment?.status === 'refunded';
  const waiting = booking.status === 'initiated';

  return (
    <article className={`ticket ${onCancel ? '[--stub:150px]' : '[--stub:92px]'} md:[--stub:240px] ${booking.status === 'cancelled' ? '[--stub-bg:theme(colors.ink.100)]' : ''}`}>
      <div className="flex-1 p-5 sm:px-7 sm:py-6">
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-base text-ink-600">
          <span className={`badge ${status.style}`}>{status.label}</span>
          {flight && <span className="font-semibold text-ink-900">{flight.flightNumber}</span>}
          {flight && <span>{formatDateLong(flight.departureTime)}{onCancel && `, ${leavesIn(flight.departureTime)}`}</span>}
        </div>
        {flight ? <Route flight={flight} /> : <p className="text-ink-600">Flight #{booking.flightId}</p>}
        {flight?.status === 'cancelled' && <p className="mt-4 font-medium text-danger-600">This flight was cancelled by the airline</p>}
      </div>
      <div className="ticket-stub flex flex-col justify-center gap-3 md:px-6">
        <div className="flex items-end justify-between gap-3 md:block">
          <div>
            <p className={`font-display text-[34px] font-bold leading-none tabular-nums ${refunded ? 'text-ink-500 line-through decoration-2' : ''}`}>{formatCurrency(booking.totalCost)}</p>
            {refunded && <p className="font-semibold text-success-700">Refunded</p>}
          </div>
          <p className="text-sm text-ink-600">{booking.noOfSeats} {booking.noOfSeats === 1 ? 'seat' : 'seats'}, {bookingRef(booking.id)}</p>
        </div>
        {onCancel && (
          <div className="flex items-center justify-between gap-3 md:flex-col md:items-stretch md:gap-1">
            <a href={href(`/booking/${booking.id}`)} className={waiting ? 'btn-primary' : 'btn-dark'}>{waiting ? 'Pay now' : 'Boarding pass'}</a>
            <CancelButton paid={booking.status === 'booked'} onCancel={onCancel} />
          </div>
        )}
      </div>
    </article>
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

  const button = 'min-h-[40px] px-1 text-base font-semibold underline-offset-4 hover:underline disabled:opacity-60';
  if (!confirming) {
    return (
      <div className="text-center">
        <button onClick={() => { setError(''); setConfirming(true); }} className={`${button} text-danger-600`}>Cancel booking</button>
        {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      </div>
    );
  }
  return (
    <div className="text-center">
      <p className="text-sm text-ink-700">{paid ? 'Cancel and get a refund?' : 'Cancel this booking?'}</p>
      <div className="flex justify-center gap-4">
        <button onClick={confirm} disabled={cancelling} className={`${button} text-danger-600`}>{cancelling ? 'Cancelling' : 'Yes, cancel'}</button>
        <button onClick={() => setConfirming(false)} disabled={cancelling} className={button}>Keep it</button>
      </div>
    </div>
  );
}
