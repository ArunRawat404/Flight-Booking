import { useEffect, useState } from 'react';
import { Plane, Building2, MapPin, UserCog, Plus, Trash2, Loader2, CheckCircle2, AlertCircle, X } from 'lucide-react';
import { api } from '@/lib/api';
import type { Flight, Airplane, Airport, City } from '@/types';
import { useAuth } from '@/lib/auth';
import { markStepDone } from '@/lib/demoSteps';
import { ErrorBanner } from '@/components/Feedback';
import { formatCurrency, formatClock, formatDate } from '@/lib/format';

type Tab = 'flights' | 'airplanes' | 'airports' | 'cities' | 'roles';

export function AdminPage() {
  const { user, hasRole, isDemo } = useAuth();
  const [tab, setTab] = useState<Tab>('flights');

  if (!user || (!hasRole('admin') && !hasRole('flight_company'))) {
    return (
      <div className="min-h-screen bg-lagoon-50 pt-20 grid place-items-center px-4">
        <div className="panel p-8 text-center max-w-sm">
          <div className="grid place-items-center w-14 h-14 rounded-xl bg-danger-50 text-danger-600 mx-auto mb-4">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="font-display font-bold text-lg text-ink-900">Admin access required</h1>
          <p className="text-sm text-ink-600 mt-2">You need an admin or flight company role to view this area.</p>
        </div>
      </div>
    );
  }

  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'flights', label: 'Flights', icon: <Plane className="w-4 h-4" /> },
    { key: 'airplanes', label: 'Aircraft', icon: <Plane className="w-4 h-4" /> },
    { key: 'airports', label: 'Airports', icon: <Building2 className="w-4 h-4" /> },
    { key: 'cities', label: 'Cities', icon: <MapPin className="w-4 h-4" /> },
    ...(hasRole('admin') ? [{ key: 'roles' as const, label: 'Roles', icon: <UserCog className="w-4 h-4" /> }] : []),
  ];

  return (
    <div className="min-h-screen bg-ink-50 pb-20 pt-[68px]">
      <div className="bg-lagoon-600 text-white">
        <div className="page pt-10">
          <h1 className="text-5xl font-bold leading-none sm:text-6xl">Admin</h1>
          <div role="tablist" aria-label="What to manage" className="no-scrollbar mt-7 flex gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={`flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-t-lg px-4 font-semibold sm:px-5 transition-colors ${tab === t.key ? 'bg-ink-50 text-ink-950' : 'hover:bg-lagoon-700'}`}
              >
                <span className="max-sm:hidden">{t.icon}</span>{t.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="page pt-8">
        {isDemo && (
          <p className="mb-6 rounded-lg bg-marigold-200 px-4 py-3 text-base text-ink-950">
            {tab === 'flights'
              ? 'Your own flights are on top. Add, edit or cancel them, only you can see them.'
              : 'This is view only in the demo, because all visitors share it.'}
          </p>
        )}

        {tab === 'flights' && <FlightsAdmin />}
        {tab === 'airplanes' && <AirplanesAdmin />}
        {tab === 'airports' && <AirportsAdmin />}
        {tab === 'cities' && <CitiesAdmin />}
        {tab === 'roles' && <RolesAdmin />}
      </div>
    </div>
  );
}

const ROWS_AT_ONCE = 20;

function FlightsAdmin() {
  const { user, isDemo } = useAuth();
  const [shown, setShown] = useState(ROWS_AT_ONCE);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [airplanes, setAirplanes] = useState<Airplane[]>([]);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([api.getFlights({ includeCancelled: true }), api.getAirplanes(), api.getAirports()]).then(([f, a, ap]) => {
      setLoading(false);
      const messages: string[] = [];
      if (f.success) setFlights(f.data);
      else { setFlights([]); messages.push(f.message); }
      if (a.success) setAirplanes(a.data);
      else { setAirplanes([]); messages.push(a.message); }
      if (ap.success) setAirports(ap.data);
      else { setAirports([]); messages.push(ap.message); }
      setError(messages.join('; '));
    });
  };

  useEffect(() => { load(); }, []);

  const [form, setForm] = useState({
    flightNumber: '', airplaneId: '', departureAirportId: '', arrivalAirportId: '',
    departureTime: '', arrivalTime: '', price: '', boardingGate: '', totalSeats: '',
  });

  const isOwn = (f: Flight) => isDemo && f.demoUserId === user?.id;
  const sorted = [...flights].sort((a, b) =>
    Number(isOwn(b)) - Number(isOwn(a)) || new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime());

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await api.createFlight({
      ...form,
      airplaneId: Number(form.airplaneId),
      price: Number(form.price),
      totalSeats: Number(form.totalSeats),
      departureTime: new Date(form.departureTime).toISOString(),
      arrivalTime: new Date(form.arrivalTime).toISOString(),
    });
    setSaving(false);
    if (res.success) {
      markStepDone('admin');
      setShowForm(false);
      setForm({ flightNumber: '', airplaneId: '', departureAirportId: '', arrivalAirportId: '', departureTime: '', arrivalTime: '', price: '', boardingGate: '', totalSeats: '' });
      load();
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="space-y-4">
      <FlightNumbers flights={flights} loading={loading} />
      <div className="flex items-center justify-between pt-3">
        <h2 className="text-3xl font-bold">All flights</h2>
        <button onClick={() => setShowForm((s) => !s)} className="btn-dark text-sm">
          {showForm ? <><X className="w-4 h-4" /> Close</> : <><Plus className="w-4 h-4" /> Add flight</>}
        </button>
      </div>

      {error && <ErrorBanner message={error} />}

      {showForm && (
        <form onSubmit={create} className="panel p-6 animate-fade-down">
          <h3 className="font-display font-semibold text-ink-900 mb-4">Create new flight</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label" htmlFor="admin-1">Flight number</label><input id="admin-1" required value={form.flightNumber} onChange={(e) => setForm({ ...form, flightNumber: e.target.value })} className="input" placeholder="UK 808" /></div>
            <div><label className="label" htmlFor="admin-2">Aircraft</label>
              <select id="admin-2" required value={form.airplaneId} onChange={(e) => setForm({ ...form, airplaneId: e.target.value })} className="input">
                <option value="">Select aircraft</option>
                {airplanes.map((a) => <option key={a.id} value={a.id}>{a.modelNumber} (cap {a.capacity})</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="admin-3">Departure airport</label>
              <select id="admin-3" required value={form.departureAirportId} onChange={(e) => setForm({ ...form, departureAirportId: e.target.value })} className="input">
                <option value="">Select airport</option>
                {airports.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.city?.name ?? a.name}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="admin-4">Arrival airport</label>
              <select id="admin-4" required value={form.arrivalAirportId} onChange={(e) => setForm({ ...form, arrivalAirportId: e.target.value })} className="input">
                <option value="">Select airport</option>
                {airports.map((a) => <option key={a.code} value={a.code}>{a.code} — {a.city?.name ?? a.name}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="admin-5">Departure time</label><input id="admin-5" required type="datetime-local" value={form.departureTime} onChange={(e) => setForm({ ...form, departureTime: e.target.value })} className="input" /></div>
            <div><label className="label" htmlFor="admin-6">Arrival time</label><input id="admin-6" required type="datetime-local" value={form.arrivalTime} onChange={(e) => setForm({ ...form, arrivalTime: e.target.value })} className="input" /></div>
            <div><label className="label" htmlFor="admin-7">Price (₹)</label><input id="admin-7" required type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="input" placeholder="4200" /></div>
            <div><label className="label" htmlFor="admin-8">Boarding gate</label><input id="admin-8" value={form.boardingGate} onChange={(e) => setForm({ ...form, boardingGate: e.target.value })} className="input" placeholder="12A" /></div>
            <div><label className="label" htmlFor="admin-9">Total seats</label><input id="admin-9" required type="number" value={form.totalSeats} onChange={(e) => setForm({ ...form, totalSeats: e.target.value })} className="input" placeholder="150" /></div>
          </div>
          <button type="submit" disabled={saving} className="btn-dark mt-5">{saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : 'Create flight'}</button>
        </form>
      )}

      {loading ? (
        <div className="panel p-8 text-center text-ink-600"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>
      ) : (
        <div className="panel overflow-hidden">
          <div className="relative overflow-x-auto">
            <table className="w-full text-base">
              <thead className="border-b border-ink-200 text-ink-600 text-sm">
                <tr>
                  <Th>Flight</Th><Th>Route</Th><Th>Departs</Th><Th>Arrives</Th><Th>Price</Th><Th>Gate</Th><Th>Seats</Th><Th><span className="sr-only">Actions</span></Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {sorted.slice(0, shown).map((f) => (
                  <FlightRow
                    key={f.id}
                    flight={f}
                    isOwn={isOwn(f)}
                    readOnly={isDemo && !isOwn(f)}
                    onChange={(changed) => setFlights((all) => all.map((x) => (x.id === f.id ? { ...x, ...changed } : x)))}
                    onError={setError}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {shown < sorted.length && (
            <button onClick={() => setShown((n) => n + ROWS_AT_ONCE)} className="w-full py-3 border-t border-ink-100 text-sm font-medium text-lagoon-600 hover:bg-lagoon-50 transition">
              Show more ({sorted.length - shown} left)
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** A quick look at the next 24 hours. */
function FlightNumbers({ flights, loading }: { flights: Flight[]; loading: boolean }) {
  const soon = flights.filter((f) => f.status !== 'cancelled' && new Date(f.departureTime).getTime() < Date.now() + 86400000);
  const numbers = [
    { label: 'Leaving in 24 hours', value: soon.length },
    { label: 'Seats left on them', value: soon.reduce((sum, f) => sum + f.totalSeats, 0) },
    { label: 'Flights planned', value: flights.filter((f) => f.status !== 'cancelled').length },
    { label: 'Cancelled', value: flights.filter((f) => f.status === 'cancelled').length },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {numbers.map((n) => (
        <div key={n.label} className="panel px-5 py-4">
          <dt className="text-base text-ink-600">{n.label}</dt>
          <dd className="font-display text-5xl font-bold leading-none tabular-nums">{loading ? '–' : n.value.toLocaleString('en-IN')}</dd>
        </div>
      ))}
    </dl>
  );
}

interface FlightRowProps {
  flight: Flight;
  isOwn: boolean;
  readOnly: boolean;
  onChange: (changed: Partial<Flight>) => void;
  onError: (message: string) => void;
}

function FlightRow({ flight, isOwn, readOnly, onChange, onError }: FlightRowProps) {
  const [mode, setMode] = useState<'view' | 'edit' | 'cancel'>('view');
  const [price, setPrice] = useState('');
  const [gate, setGate] = useState('');
  const [saving, setSaving] = useState(false);

  const cancelled = flight.status === 'cancelled';
  const canChange = !readOnly && !cancelled && new Date(flight.departureTime) > new Date();

  const startEdit = () => {
    setPrice(String(flight.price));
    setGate(flight.boardingGate ?? '');
    setMode('edit');
  };

  const save = async () => {
    setSaving(true);
    onError('');
    const res = await api.updateFlight(flight.id, { price: Number(price), boardingGate: gate.trim() });
    setSaving(false);
    if (!res.success) return onError(res.message);
    markStepDone('admin');
    onChange({ price: res.data.price, boardingGate: res.data.boardingGate });
    setMode('view');
  };

  const cancel = async () => {
    setSaving(true);
    onError('');
    const res = await api.cancelFlight(flight.id);
    setSaving(false);
    setMode('view');
    if (!res.success) return onError(res.message);
    markStepDone('admin');
    onChange({ status: 'cancelled' });
  };

  const action = 'font-medium hover:underline disabled:opacity-60';

  return (
    <tr className={cancelled ? 'text-ink-600' : 'hover:bg-lagoon-50/50'}>
      <Td>
        <span className={`font-semibold ${cancelled ? '' : 'text-ink-900'}`}>{flight.flightNumber}</span>
        {isOwn && !cancelled && <span className="badge bg-success-100 text-success-700 ml-2">Yours</span>}
        {cancelled && <span className="badge bg-danger-50 text-danger-600 ml-2">Cancelled</span>}
      </Td>
      <Td className="whitespace-nowrap">{flight.departureAirportId} to {flight.arrivalAirportId}</Td>
      <Td><b className="font-semibold">{formatClock(flight.departureTime)}</b> <span className="whitespace-nowrap text-ink-600">{formatDate(flight.departureTime)}</span></Td>
      <Td><b className="font-semibold">{formatClock(flight.arrivalTime)}</b></Td>
      <Td className={cancelled ? '' : 'font-semibold'}>
        {mode === 'edit'
          ? <input aria-label="Price" type="number" min="1" value={price} onChange={(e) => setPrice(e.target.value)} className="input py-1 w-24" />
          : formatCurrency(flight.price)}
      </Td>
      <Td>
        {mode === 'edit'
          ? <input aria-label="Boarding gate" maxLength={10} value={gate} onChange={(e) => setGate(e.target.value)} className="input py-1 w-20" />
          : flight.boardingGate || '—'}
      </Td>
      <Td>{flight.totalSeats}</Td>
      <Td>
        <div className="flex items-center justify-end gap-3 whitespace-nowrap">
          {mode === 'view' && canChange && (
            <>
              <button onClick={startEdit} className={`${action} text-lagoon-600`}>Edit</button>
              <button onClick={() => setMode('cancel')} className={`${action} text-danger-600`}>Cancel flight</button>
            </>
          )}
          {mode === 'edit' && (
            <>
              <button onClick={save} disabled={saving} className={`${action} text-lagoon-600`}>{saving ? 'Saving…' : 'Save'}</button>
              <button onClick={() => setMode('view')} disabled={saving} className={`${action} text-ink-600`}>Close</button>
            </>
          )}
          {mode === 'cancel' && (
            <>
              <span className="text-ink-600">Refund all bookings?</span>
              <button onClick={cancel} disabled={saving} className={`${action} text-danger-600`}>{saving ? 'Cancelling…' : 'Yes, cancel'}</button>
              <button onClick={() => setMode('view')} disabled={saving} className={`${action} text-ink-600`}>Keep</button>
            </>
          )}
        </div>
      </Td>
    </tr>
  );
}

function AirplanesAdmin() {
  const [items, setItems] = useState<Airplane[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [model, setModel] = useState('');
  const [capacity, setCapacity] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.getAirplanes().then((r) => {
      setLoading(false);
      if (r.success) { setError(''); setItems(r.data); }
      else { setItems([]); setError(r.message); }
    });
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await api.createAirplane({ modelNumber: model, capacity: Number(capacity) });
    setSaving(false);
    if (res.success) { setShowForm(false); setModel(''); setCapacity(''); load(); }
    else setError(res.message);
  };

  const remove = async (id: number) => {
    const res = await api.deleteAirplane(id);
    if (!res.success) setError(res.message);
    load();
  };

  return (
    <AdminList
      title="Aircraft"
      count={items.length}
      loading={loading}
      showForm={showForm}
      onToggle={() => setShowForm((s) => !s)}
      form={
        <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="label" htmlFor="admin-10">Model number</label><input id="admin-10" required value={model} onChange={(e) => setModel(e.target.value)} className="input" placeholder="A320" /></div>
          <div><label className="label" htmlFor="admin-11">Capacity</label><input id="admin-11" required type="number" max={1000} value={capacity} onChange={(e) => setCapacity(e.target.value)} className="input" placeholder="180" /></div>
          <button type="submit" disabled={saving} className="btn-dark sm:col-span-2">{saving ? 'Saving…' : 'Add aircraft'}</button>
        </form>
      }
      headers={['Model', 'Capacity']}
      rows={items.map((a) => [a.modelNumber, String(a.capacity)])}
      ids={items.map((a) => a.id)}
      onDelete={remove}
      emptyText="No aircraft yet"
      error={error}
    />
  );
}

function AirportsAdmin() {
  const [items, setItems] = useState<Airport[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', address: '', cityId: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    Promise.all([api.getAirports(), api.getCities()]).then(([ap, c]) => {
      setLoading(false);
      const messages: string[] = [];
      if (ap.success) setItems(ap.data);
      else { setItems([]); messages.push(ap.message); }
      if (c.success) setCities(c.data);
      else {
        setCities([]);
        messages.push(c.message);
      }
      setError(messages.join('; '));
    });
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await api.createAirport({ ...form, cityId: Number(form.cityId) });
    setSaving(false);
    if (res.success) { setShowForm(false); setForm({ name: '', code: '', address: '', cityId: '' }); load(); }
    else setError(res.message);
  };

  const remove = async (id: number) => {
    const res = await api.deleteAirport(id);
    if (!res.success) setError(res.message);
    load();
  };

  return (
    <AdminList
      title="Airports"
      count={items.length}
      loading={loading}
      showForm={showForm}
      onToggle={() => setShowForm((s) => !s)}
      error={error}
      form={
        <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className="label" htmlFor="admin-12">Name</label><input id="admin-12" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input" placeholder="Chhatrapati Shivaji Intl" /></div>
          <div><label className="label" htmlFor="admin-13">Code</label><input id="admin-13" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="input" placeholder="BOM" /></div>
          <div><label className="label" htmlFor="admin-14">Address</label><input id="admin-14" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="input" placeholder="Mumbai, MH" /></div>
          <div><label className="label" htmlFor="admin-15">City</label>
            <select id="admin-15" required value={form.cityId} onChange={(e) => setForm({ ...form, cityId: e.target.value })} className="input">
              <option value="">{cities.length ? 'Select city' : 'No cities available'}</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button type="submit" disabled={saving} className="btn-dark sm:col-span-2">{saving ? 'Saving…' : 'Add airport'}</button>
        </form>
      }
      headers={['Code', 'Name', 'City']}
      rows={items.map((a) => [a.code, a.name, a.city?.name ?? `#${a.cityId}`])}
      ids={items.map((a) => a.id)}
      onDelete={remove}
      emptyText="No airports yet"
    />
  );
}

function CitiesAdmin() {
  const { isDemo } = useAuth();
  const [items, setItems] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.getCities().then((r) => {
      setLoading(false);
      if (r.success) { setError(''); setItems(r.data); }
      else { setItems([]); setError(r.message); }
    });
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const res = await api.createCity(name);
    setSaving(false);
    if (res.success) { setShowForm(false); setName(''); load(); }
    else setError(res.message);
  };

  const remove = async (id: number) => {
    const res = await api.deleteCity(id);
    if (!res.success) setError(res.message);
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-600">{items.length} cities</p>
        {!isDemo && (
          <button onClick={() => setShowForm((s) => !s)} className="btn-dark text-sm">
            {showForm ? <><X className="w-4 h-4" /> Close</> : <><Plus className="w-4 h-4" /> Add city</>}
          </button>
        )}
      </div>
      {error && <ErrorBanner message={error} />}
      {showForm && (
        <form onSubmit={create} className="panel p-6 animate-fade-down">
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 w-full"><label className="label" htmlFor="admin-city">City name</label><input id="admin-city" required value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Mumbai" /></div>
            <button type="submit" disabled={saving} className="btn-dark">{saving ? 'Saving…' : 'Add city'}</button>
          </div>
        </form>
      )}
      {loading ? (
        <div className="panel p-8 text-center text-ink-600"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>
      ) : items.length === 0 ? (
        <div className="panel p-8 text-center text-ink-600 text-sm">No cities yet</div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((c) => (
            <div key={c.id} className={`flex items-center gap-2 bg-white border border-ink-100 rounded-xl pl-4 py-2 ${isDemo ? 'pr-4' : 'pr-1.5'}`}>
              <MapPin className="w-4 h-4 text-lagoon-500" />
              <span className="text-sm font-medium text-ink-800">{c.name}</span>
              {!isDemo && (
                <button onClick={() => remove(c.id)} aria-label="Delete" className="grid place-items-center w-7 h-7 rounded-lg text-ink-600 hover:text-danger-600 hover:bg-danger-50 transition">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RolesAdmin() {
  const { hasRole } = useAuth();
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState('admin');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const assign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setDone(false);
    const res = await api.addRole(Number(userId), role);
    setSaving(false);
    if (res.success) { setDone(true); setUserId(''); setTimeout(() => setDone(false), 3000); }
    else setError(res.message);
  };

  return (
    <div className="max-w-lg">
      {!hasRole('admin') && (
        <div className="panel p-4 mb-5 flex items-start gap-2.5 text-sm text-marigold-800 bg-marigold-50 border-marigold-100">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          Only admins can assign roles. You're viewing this in read-only mode.
        </div>
      )}
      <form onSubmit={assign} className="panel p-6">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="grid place-items-center w-10 h-10 rounded-xl bg-lagoon-50 text-lagoon-600"><UserCog className="w-5 h-5" /></div>
          <div>
            <h3 className="font-display font-semibold text-ink-900">Assign a role</h3>
            <p className="text-sm text-ink-600">Grant admin, customer, or flight company access</p>
          </div>
        </div>
        {error && <div className="mb-4"><ErrorBanner message={error} /></div>}
        {done && <div className="mb-4 flex items-center gap-2 rounded-xl bg-success-50 border border-success-100 px-4 py-3 text-sm text-success-700"><CheckCircle2 className="w-4 h-4" /> Role assigned successfully.</div>}
        <div className="space-y-4">
          <div><label className="label" htmlFor="admin-16">User ID</label><input id="admin-16" required type="number" value={userId} onChange={(e) => setUserId(e.target.value)} className="input" placeholder="12" /></div>
          <div><label className="label" htmlFor="admin-17">Role</label>
            <select id="admin-17" value={role} onChange={(e) => setRole(e.target.value)} className="input">
              <option value="admin">Admin</option>
              <option value="customer">Customer</option>
              <option value="flight_company">Flight Company</option>
            </select>
          </div>
          <button type="submit" disabled={saving || !hasRole('admin')} className="btn-dark w-full">{saving ? 'Assigning…' : 'Assign role'}</button>
        </div>
      </form>
    </div>
  );
}

function AdminList({ title, count, loading, showForm, onToggle, form, headers, rows, ids, onDelete, emptyText, error }: {
  title: string; count: number; loading: boolean; showForm: boolean; onToggle: () => void;
  form: React.ReactNode; headers: string[]; rows: string[][];
  /** Record ids parallel to `rows`; the delete call needs the record's own id, not its row position. */
  ids: number[];
  onDelete: (id: number) => void; emptyText: string; error?: string;
}) {
  const { isDemo } = useAuth();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-600">{count} {title.toLowerCase()}</p>
        {!isDemo && (
          <button onClick={onToggle} className="btn-dark text-sm">
            {showForm ? <><X className="w-4 h-4" /> Close</> : <><Plus className="w-4 h-4" /> Add</>}
          </button>
        )}
      </div>
      {error && <ErrorBanner message={error} />}
      {showForm && <div className="panel p-6 animate-fade-down">{form}</div>}
      {loading ? (
        <div className="panel p-8 text-center text-ink-600"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>
      ) : rows.length === 0 ? (
        <div className="panel p-8 text-center text-ink-600 text-sm">{emptyText}</div>
      ) : (
        <div className="panel overflow-hidden">
          <div className="relative overflow-x-auto">
            <table className="w-full text-base">
              <thead className="border-b border-ink-200 text-ink-600 text-sm">
                <tr>{headers.map((h) => <Th key={h}>{h}</Th>)}{!isDemo && <Th>Actions</Th>}</tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((row, i) => (
                  <tr key={ids[i] ?? i} className="hover:bg-lagoon-50/50">
                    {row.map((cell, j) => <Td key={j}>{cell}</Td>)}
                    {!isDemo && (
                      <Td>
                        <button onClick={() => onDelete(ids[i])} aria-label="Delete" className="text-ink-600 hover:text-danger-600 transition"><Trash2 className="w-4 h-4" /></button>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th scope="col" className="text-left font-semibold px-4 py-3">{children}</th>;
}
function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3.5 tabular-nums ${className}`}>{children}</td>;
}
