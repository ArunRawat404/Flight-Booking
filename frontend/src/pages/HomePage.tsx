import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { formatCurrency, tomorrowISO } from '@/lib/format';
import { GITHUB_URL, href } from '@/lib/links';
import { Aircraft } from '@/components/art/Aircraft';
import { HeroScene } from '@/components/art/HeroScene';
import { CityPoster } from '@/components/art/CityPoster';
import { DepartureBoard, useNextDepartures } from '@/components/DepartureBoard';
import { SearchTicket } from '@/components/SearchTicket';
import { TryDemoButton } from '@/components/TryDemoButton';
import type { Flight } from '@/types';

const CITIES = [
  { code: 'DEL', name: 'Delhi' },
  { code: 'BOM', name: 'Mumbai' },
  { code: 'BLR', name: 'Bengaluru' },
  { code: 'HYD', name: 'Hyderabad' },
  { code: 'MAA', name: 'Chennai' },
  { code: 'CCU', name: 'Kolkata' },
];

/** Every line here is a check in tests/e2e, run against the real services. */
const PROMISES = [
  { number: '8 to 1', title: 'Last seat, one winner', text: 'Eight people book the last seat at the same moment. One gets it, the others are told it is gone.' },
  { number: '3 to 1', title: 'Never charged twice', text: 'The same payment arrives three times because of a bad connection. It is taken once.' },
  { number: '5 min', title: 'Seats come back', text: 'A seat is held for five minutes. Not paid? It goes back on sale by itself.' },
  { number: '0 lost', title: 'Email down, booking fine', text: 'Mails wait in a queue and are tried again, so a booking never fails because of them.' },
];

function cheapestTo(flights: Flight[] | null, code: string): Flight | undefined {
  return flights?.filter((f) => f.arrivalAirportId === code).sort((a, b) => a.price - b.price)[0];
}

export function HomePage() {
  const { user, loading } = useAuth();
  const departures = useNextDepartures();

  return (
    <>
      <section className="relative overflow-x-clip">
        <HeroScene />
        <div className="page relative flex min-h-[660px] flex-col pb-10 pt-[112px] sm:min-h-[700px] sm:pt-[132px] lg:min-h-[max(740px,min(40vw,84vh))]">
          <h1 className="max-w-[9ch] text-[clamp(56px,11vw,112px)] font-bold leading-[.9] text-lagoon-900">Where to next?</h1>
          <p className="mt-5 max-w-[30ch] text-xl font-medium leading-snug text-lagoon-900">
            Six Indian cities, flights every day. Hold a seat, pay, and cancel any time before take off.
          </p>
          {!loading && !user && (
            <div className="mt-6">
              <TryDemoButton label="Try the demo, no sign up" className="btn-dark" errorClassName="text-danger-700" />
            </div>
          )}
          <div className="mt-auto">
            <div className="-mr-8 ml-10 mt-6 -rotate-[9deg] sm:hidden"><Aircraft className="w-full animate-take-off" /></div>
            <div className="pt-8 sm:pt-32"><SearchTicket /></div>
          </div>
        </div>
      </section>

      <section className="page py-16 sm:py-20" aria-labelledby="departures">
        <h2 id="departures" className="text-[40px] font-bold leading-none sm:text-5xl">Next departures</h2>
        <p className="mb-6 mt-2 text-ink-600">Live from the flight service. Pick one to book it.</p>
        <DepartureBoard flights={departures} />
      </section>

      <section className="bg-marigold-50 py-16 sm:py-20" aria-labelledby="cities">
        <div className="page">
          <h2 id="cities" className="mb-7 text-[40px] font-bold leading-none sm:text-5xl">Six cities to start with</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {CITIES.map((city) => {
              const flight = cheapestTo(departures, city.code);
              const from = flight?.departureAirportId ?? (city.code === 'DEL' ? 'BLR' : 'DEL');
              return (
                <li key={city.code}>
                  <a href={href(`/search?${new URLSearchParams({ from, to: city.code, date: tomorrowISO() })}`)} className="group block">
                    <span className="block overflow-hidden rounded-lg">
                      <CityPoster code={city.code} className="block aspect-[4/5] w-full transition-transform duration-500 group-hover:scale-105" />
                    </span>
                    <span className="mt-3 block font-display text-[26px] font-bold leading-none group-hover:underline decoration-2 underline-offset-4">{city.name}</span>
                    <span className="mt-1 block min-h-[24px] text-base text-ink-600">{flight && <>{formatCurrency(flight.price)} from {CITIES.find((c) => c.code === from)?.name ?? from}</>}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section className="bg-lagoon-600 py-16 text-white sm:py-20" aria-labelledby="promises">
        <div className="page">
          <h2 id="promises" className="max-w-[18ch] text-[40px] font-bold leading-none sm:text-5xl">A seat is never sold twice</h2>
          <p className="mt-3 max-w-[62ch] text-lg text-lagoon-50">
            Booking is easy until many people want the same seat. These cases are tested against the real services: Node.js, MySQL and RabbitMQ behind one gateway.
          </p>
          <dl className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {PROMISES.map((p) => (
              <div key={p.title}>
                <dt>
                  <span className="block font-display text-[64px] font-bold leading-none text-marigold-300">{p.number}</span>
                  <span className="mt-3 block text-xl font-semibold">{p.title}</span>
                </dt>
                <dd className="mt-1.5 text-lagoon-50">{p.text}</dd>
              </div>
            ))}
          </dl>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="btn mt-10 bg-white text-lagoon-900 hover:bg-marigold-100">
            See the code and tests <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </section>
    </>
  );
}
