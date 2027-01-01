import { useId, useState, type FormEvent } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useAirports } from '@/lib/airports';
import { useNavigate } from '@/lib/router';
import { todayISO, tomorrowISO } from '@/lib/format';
import { AirportPicker } from '@/components/AirportPicker';
import { Stepper } from '@/components/Stepper';

/** The search form of the home page, as a boarding pass with the button on the stub. */
export function SearchTicket() {
  const nav = useNavigate();
  const dateId = useId();
  const airports = useAirports();
  const [from, setFrom] = useState('BLR');
  const [to, setTo] = useState('DEL');
  const [date, setDate] = useState(tomorrowISO());
  const [travelers, setTravelers] = useState(1);

  const search = (e: FormEvent) => {
    e.preventDefault();
    nav(`/search?${new URLSearchParams({ from, to, date, travelers: String(travelers) })}`);
  };

  return (
    <form onSubmit={search} className="ticket" aria-label="Search flights">
      <div className="grid flex-1 grid-cols-1 items-start gap-x-6 gap-y-5 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-[1.25fr_auto_1.25fr_1fr_auto]">
        <AirportPicker label="From" value={from} airports={airports} exclude={to} onChange={setFrom} />
        <button type="button" aria-label="Swap from and to" onClick={() => { setFrom(to); setTo(from); }}
          className="hidden h-11 w-11 place-items-center self-center rounded-full border border-ink-300 text-ink-800 transition-colors hover:border-ink-900 lg:grid">
          <ArrowLeftRight className="h-5 w-5" />
        </button>
        <AirportPicker label="To" value={to} airports={airports} exclude={from} onChange={setTo} />
        <div>
          <label htmlFor={dateId} className="block text-sm font-semibold text-ink-600">Date</label>
          <input id={dateId} type="date" required min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)}
            className="h-[43px] w-full cursor-pointer bg-transparent text-lg font-medium text-ink-800 focus:outline-none" />
          <div className="h-0.5 rounded bg-ink-200" />
        </div>
        <div>
          <span className="block pb-1 text-sm font-semibold text-ink-600">Travellers</span>
          <Stepper value={travelers} unit="traveller" onChange={setTravelers} />
        </div>
      </div>
      <div className="ticket-stub grid place-items-center md:px-5">
        <button type="submit" className="btn-primary min-h-[54px] w-full text-lg">Search flights</button>
      </div>
    </form>
  );
}
