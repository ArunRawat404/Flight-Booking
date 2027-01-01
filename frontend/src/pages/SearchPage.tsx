import { useEffect, useState, useMemo } from 'react';
import { ArrowLeft, SlidersHorizontal, Plane, AlertCircle, Search as SearchIcon, X } from 'lucide-react';
import { useRoute, useNavigate } from '@/lib/router';
import { api } from '@/lib/api';
import type { Flight, Airport, FlightQuery } from '@/types';
import { FlightCard, FlightCardSkeleton } from '@/components/FlightCard';
import { ErrorBanner, EmptyState } from '@/components/Feedback';
import { tomorrowISO, formatCurrency } from '@/lib/format';

type SortKey = 'price_ASC' | 'price_DESC' | 'departureTime_ASC';

export function SearchPage() {
  const route = useRoute();
  const nav = useNavigate();
  const from = route.query.get('from') ?? 'BLR';
  const to = route.query.get('to') ?? 'DEL';
  const date = route.query.get('date') ?? tomorrowISO();
  const travelers = Number(route.query.get('travelers') ?? '1');

  const [flights, setFlights] = useState<Flight[]>([]);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sort, setSort] = useState<SortKey>('departureTime_ASC');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    api.getAirports().then((res) => {
      if (res.success) setAirports(res.data);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    const query: FlightQuery = {
      trips: `${from}-${to}`,
      travelers,
      tripDate: date,
      sort,
    };
    if (minPrice || maxPrice) {
      query.price = maxPrice ? `${minPrice || 0}-${maxPrice}` : `${minPrice}`;
    }
    api.getFlights(query).then((res) => {
      setLoading(false);
      if (res.success) setFlights(res.data);
      else setError(res.message);
    });
  }, [from, to, date, travelers, sort, minPrice, maxPrice]);

  const fromAirport = useMemo(() => airports.find((a) => a.code === from), [airports, from]);
  const toAirport = useMemo(() => airports.find((a) => a.code === to), [airports, to]);

  const lowest = flights.length ? Math.min(...flights.map((f) => f.price)) : 0;

  return (
    <div className="min-h-screen bg-sky-50 pt-20">
      {/* Search summary bar */}
      <div className="bg-white border-b border-ink-100 sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => nav('/')} className="grid place-items-center w-9 h-9 rounded-lg hover:bg-sky-50 text-ink-500 transition shrink-0">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <div>
                  <p className="font-display font-bold text-lg text-ink-900">{from}</p>
                  <p className="text-xs text-ink-400">{fromAirport?.city?.name ?? ''}</p>
                </div>
              </div>
              <Plane className="w-5 h-5 text-sky-500 -rotate-45 mx-1" />
              <div>
                <p className="font-display font-bold text-lg text-ink-900">{to}</p>
                <p className="text-xs text-ink-400">{toAirport?.city?.name ?? ''}</p>
              </div>
              <div className="ml-4 hidden sm:block">
                <p className="text-xs text-ink-400">Date</p>
                <p className="text-sm font-medium text-ink-700">{new Date(date).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
              </div>
              <div className="hidden sm:block">
                <p className="text-xs text-ink-400">Travelers</p>
                <p className="text-sm font-medium text-ink-700">{travelers} {travelers === 1 ? 'adult' : 'adults'}</p>
              </div>
            </div>
            <button onClick={() => setShowFilters((s) => !s)} className="btn-outline text-sm lg:hidden">
              <SlidersHorizontal className="w-4 h-4" /> Filters
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex gap-8">
          {/* Filters sidebar */}
          <aside className={`lg:w-64 shrink-0 ${showFilters ? 'fixed inset-0 z-50 bg-black/40 lg:bg-transparent lg:static lg:z-auto' : 'hidden lg:block'}`}>
            <div className={`${showFilters ? 'absolute right-0 top-0 bottom-0 w-72 max-w-[80vw] bg-white p-5 overflow-y-auto lg:static lg:w-auto lg:p-0' : ''}`}>
              {showFilters && (
                <div className="flex items-center justify-between mb-4 lg:hidden">
                  <h3 className="font-semibold">Filters</h3>
                  <button onClick={() => setShowFilters(false)}><X className="w-5 h-5 text-ink-500" /></button>
                </div>
              )}
              <div className="card p-5 lg:sticky lg:top-32">
                <h3 className="font-display font-semibold text-ink-900 mb-4 flex items-center gap-2"><SlidersHorizontal className="w-4 h-4 text-sky-500" /> Filters</h3>

                <div className="mb-5">
                  <label className="label">Sort by</label>
                  <div className="space-y-2">
                    <SortRadio label="Earliest departure" value="departureTime_ASC" current={sort} onChange={setSort} />
                    <SortRadio label="Lowest price" value="price_ASC" current={sort} onChange={setSort} />
                    <SortRadio label="Highest price" value="price_DESC" current={sort} onChange={setSort} />
                  </div>
                </div>

                <div>
                  <label className="label">Price range (₹)</label>
                  <div className="flex items-center gap-2">
                    <input type="number" placeholder="Min" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="input !py-2 text-sm" />
                    <span className="text-ink-300">–</span>
                    <input type="number" placeholder="Max" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="input !py-2 text-sm" />
                  </div>
                  {(minPrice || maxPrice) && (
                    <button onClick={() => { setMinPrice(''); setMaxPrice(''); }} className="text-xs text-sky-600 hover:underline mt-2">Clear price</button>
                  )}
                </div>
              </div>
            </div>
          </aside>

          {/* Results */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-4">
              <h1 className="font-display font-bold text-xl text-ink-900">
                {loading ? 'Searching flights…' : `${flights.length} ${flights.length === 1 ? 'flight' : 'flights'} found`}
              </h1>
              {!loading && flights.length > 0 && (
                <p className="text-sm text-ink-500">From <span className="font-semibold text-sky-600">{formatCurrency(lowest)}</span></p>
              )}
            </div>

            {error && <ErrorBanner message={error} />}

            <div className="space-y-3">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => <FlightCardSkeleton key={i} />)
              ) : error ? (
                <EmptyState
                  icon={<AlertCircle className="w-7 h-7" />}
                  title="Couldn't load flights"
                  description={error}
                  action={<button onClick={() => nav('/')} className="btn-outline">Back to search</button>}
                />
              ) : flights.length === 0 ? (
                <EmptyState
                  icon={<SearchIcon className="w-7 h-7" />}
                  title="No flights match your search"
                  description="Try a different date, route, or adjust your filters."
                  action={<button onClick={() => nav('/')} className="btn-primary">New search</button>}
                />
              ) : (
                flights.map((f) => (
                  <FlightCard
                    key={f.id}
                    flight={f}
                    travelers={travelers}
                    onSelect={() => nav(`/flights/${f.id}?travelers=${travelers}`)}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SortRadio({ label, value, current, onChange }: { label: string; value: SortKey; current: SortKey; onChange: (v: SortKey) => void }) {
  return (
    <label className="flex items-center gap-2.5 text-sm text-ink-700 cursor-pointer">
      <input
        type="radio"
        name="sort"
        checked={current === value}
        onChange={() => onChange(value)}
        className="w-4 h-4 text-sky-600 focus:ring-sky-500 border-ink-300"
      />
      {label}
    </label>
  );
}
