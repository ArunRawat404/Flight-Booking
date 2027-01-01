import { useState, useEffect } from 'react';
import { Plane, ArrowLeftRight, MapPin, Calendar, Users, Search, Sparkles, ShieldCheck, Ticket, Bell } from 'lucide-react';
import { useNavigate } from '@/lib/router';
import { api } from '@/lib/api';
import type { Airport } from '@/types';
import { todayISO, tomorrowISO } from '@/lib/format';
import { useAuth } from '@/lib/auth';
import { TryDemoButton } from '@/components/TryDemoButton';

export function HomePage() {
  const nav = useNavigate();
  const { user, loading } = useAuth();
  const [airports, setAirports] = useState<Airport[]>([]);
  const [from, setFrom] = useState('BLR');
  const [to, setTo] = useState('DEL');
  const [date, setDate] = useState(tomorrowISO());
  const [travelers, setTravelers] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.getAirports().then((res) => {
      if (res.success && res.data.length) setAirports(res.data);
    });
  }, []);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const params = new URLSearchParams();
    params.set('from', from);
    params.set('to', to);
    params.set('date', date);
    params.set('travelers', String(travelers));
    nav(`/search?${params.toString()}`);
  };

  return (
    <div className="relative">
      {/* Hero */}
      <section className="relative min-h-[680px] flex items-center overflow-hidden bg-ink-950">
        <div className="absolute inset-0 bg-gradient-to-br from-ink-900 via-sky-900 to-ink-950" />
        <div className="absolute inset-0 bg-grid-sky [background-size:48px_48px] opacity-25" />
        <div className="absolute -top-20 -right-20 w-[500px] h-[500px] bg-sky-500/15 rounded-full blur-3xl animate-pulse-soft" />
        <div className="absolute bottom-0 -left-32 w-[400px] h-[400px] bg-gold-500/10 rounded-full blur-3xl" />
        <div className="absolute top-24 left-1/4 text-white/10 animate-plane-fly">
          <Plane className="w-20 h-20 -rotate-45" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-16 w-full">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur animate-fade-down">
              <Sparkles className="w-3.5 h-3.5 text-gold-300" /> Node.js microservices, React, MySQL and RabbitMQ
            </span>
            <h1 className="mt-6 font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-white leading-[1.1] animate-fade-up">
              The whole sky,<br /><span className="text-sky-400">one search away.</span>
            </h1>
            <p className="mt-5 text-lg text-white/70 max-w-xl leading-relaxed animate-fade-up" style={{ animationDelay: '60ms' }}>
              Search flights, hold your seats for 5 minutes, pay, and cancel any time before take off.
            </p>
            {!loading && !user && (
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 animate-fade-up" style={{ animationDelay: '90ms' }}>
                <div>
                  <TryDemoButton label="Try the demo, no sign up" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-semibold text-ink-900 hover:bg-sky-50 transition disabled:opacity-70" errorClassName="text-danger-100" />
                </div>
                <p className="text-sm text-white/60">Booking, payment, cancellation and the admin page</p>
              </div>
            )}
          </div>

          {/* Search widget */}
          <form
            onSubmit={search}
            className="mt-10 card p-3 sm:p-4 max-w-4xl animate-fade-up shadow-xl shadow-ink-950/20"
            style={{ animationDelay: '120ms' }}
          >
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_1fr_auto] gap-3 items-end">
              <Field label="From" icon={<MapPin className="w-4 h-4" />}>
                <select value={from} onChange={(e) => setFrom(e.target.value)} className="input !border-0 !px-2 !py-2 font-semibold text-ink-900 focus:ring-0 cursor-pointer">
                  {airports.length ? airports.map((a) => (
                    <option key={a.code} value={a.code}>{a.code} — {a.city?.name ?? a.name}</option>
                  )) : <option value={from}>{from}</option>}
                </select>
              </Field>

              <button type="button" onClick={swap} className="hidden md:grid place-items-center w-10 h-10 mb-1 rounded-full bg-sky-50 text-sky-600 hover:bg-sky-100 transition mx-auto">
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <Field label="To" icon={<MapPin className="w-4 h-4" />}>
                <select value={to} onChange={(e) => setTo(e.target.value)} className="input !border-0 !px-2 !py-2 font-semibold text-ink-900 focus:ring-0 cursor-pointer">
                  {airports.length ? airports.map((a) => (
                    <option key={a.code} value={a.code}>{a.code} — {a.city?.name ?? a.name}</option>
                  )) : <option value={to}>{to}</option>}
                </select>
              </Field>

              <Field label="Date" icon={<Calendar className="w-4 h-4" />}>
                <input type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} className="input !border-0 !px-2 !py-2 font-medium text-ink-800 focus:ring-0" />
              </Field>

              <Field label="Travelers" icon={<Users className="w-4 h-4" />}>
                <div className="flex items-center rounded-xl bg-sky-50 px-1 h-[42px]">
                  <button type="button" onClick={() => setTravelers((t) => Math.max(1, t - 1))} className="grid place-items-center w-8 h-8 rounded-lg text-ink-600 hover:bg-white transition font-bold">−</button>
                  <span className="w-8 text-center font-semibold text-ink-900">{travelers}</span>
                  <button type="button" onClick={() => setTravelers((t) => Math.min(9, t + 1))} className="grid place-items-center w-8 h-8 rounded-lg text-ink-600 hover:bg-white transition font-bold">+</button>
                </div>
              </Field>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full mt-3 text-base py-3">
              <Search className="w-5 h-5" /> Search Flights
            </button>
          </form>
        </div>

        <div className="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-sky-50 to-transparent" />
      </section>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Feature icon={<Search className="w-6 h-6" />} title="Smart flight search" desc="Filter by route, date, price, and travelers. Sort by cheapest or earliest in one click." />
          <Feature icon={<Ticket className="w-6 h-6" />} title="Instant booking" desc="Reserve seats and pay securely. Get a confirmation with all your trip details." />
          <Feature icon={<Bell className="w-6 h-6" />} title="Booking updates" desc="Your booking syncs with the notification service so you stay informed." />
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="font-display font-bold text-3xl text-ink-900">Book in three simple steps</h2>
          <p className="mt-3 text-ink-500">From search to takeoff, the whole flow takes less than a minute.</p>
        </div>
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <Step n={1} icon={<Search className="w-5 h-5" />} title="Search & compare" desc="Enter your route and date, then browse matching flights with full details and live seat counts." />
          <Step n={2} icon={<Ticket className="w-5 h-5" />} title="Choose & book" desc="Pick your flight, set how many seats you need, and confirm your reservation instantly." />
          <Step n={3} icon={<ShieldCheck className="w-5 h-5" />} title="Pay & fly" desc="Complete payment securely and receive your booking confirmation. You're ready to fly." />
        </div>
      </section>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-sky-50/50 rounded-xl px-3 pt-2 pb-1.5">
      <label className="flex items-center gap-1.5 text-xs font-medium text-ink-500 mb-0.5">{icon}{label}</label>
      {children}
    </div>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="card p-6 hover:shadow-md transition-shadow animate-fade-up">
      <div className="grid place-items-center w-12 h-12 rounded-xl bg-sky-50 text-sky-600 mb-4">{icon}</div>
      <h3 className="font-display font-semibold text-lg text-ink-900">{title}</h3>
      <p className="text-sm text-ink-500 mt-2 leading-relaxed">{desc}</p>
    </div>
  );
}

function Step({ n, icon, title, desc }: { n: number; icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="relative card p-6 animate-fade-up" style={{ animationDelay: `${n * 80}ms` }}>
      <div className="absolute -top-3 -left-3 grid place-items-center w-8 h-8 rounded-full bg-sky-600 text-white text-sm font-bold shadow-md">{n}</div>
      <div className="grid place-items-center w-11 h-11 rounded-xl bg-ink-50 text-ink-600 mb-3">{icon}</div>
      <h3 className="font-display font-semibold text-lg text-ink-900">{title}</h3>
      <p className="text-sm text-ink-500 mt-2 leading-relaxed">{desc}</p>
    </div>
  );
}
