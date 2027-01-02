import type {
  Airport,
  Airplane,
  City,
  Flight,
  Booking,
  AuthUser,
  ApiResponse,
  FlightQuery,
} from '@/types';
import {
  demoFlights,
  demoAirports,
  demoAirplanes,
  demoCities,
  demoBookings,
  demoUser,
  demoToken,
} from './demoData';

const API_KEY = 'skyhaven_api_base';
const TOKEN_KEY = 'skyhaven_token';
const USER_KEY = 'skyhaven_user';

export const SESSION_ENDED = 'skyhaven-session-ended';

export type ApiBaseSource = 'override' | 'env' | 'none';

type AuthResponseData = AuthUser & { token: string };

function normaliseBase(value: string | null | undefined): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

/** Stored Settings-page override, normalised. */
function storedBase(): string {
  try {
    return normaliseBase(localStorage.getItem(API_KEY));
  } catch {
    // localStorage can throw in restricted contexts; treat as not configured.
    return '';
  }
}

/**
 * Build-time default. The user edits `.env` by hand, so the value is
 * normalised here rather than trusted verbatim.
 */
function envBase(): string {
  return normaliseBase(import.meta.env?.VITE_API_BASE_URL);
}

export function getApiBase(): string {
  return storedBase() || envBase();
}

export function getApiBaseSource(): ApiBaseSource {
  if (storedBase()) return 'override';
  if (envBase()) return 'env';
  return 'none';
}

export function setApiBase(url: string) {
  const next = normaliseBase(url);
  if (next) localStorage.setItem(API_KEY, next);
  else localStorage.removeItem(API_KEY);
}

export function isDemoMode(): boolean {
  return getApiBase() === '';
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setStoredUser(user: AuthUser | null) {
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  else localStorage.removeItem(USER_KEY);
}

function persistIdentity(data: AuthResponseData): AuthUser {
  const user: AuthUser = {
    id: Number(data?.id),
    email: typeof data?.email === 'string' ? data.email : '',
    roles: Array.isArray(data?.roles) ? data.roles : [],
  };
  if (typeof data?.token === 'string' && data.token) setToken(data.token);
  setStoredUser(user);
  return user;
}

function delay(ms = 450) {
  return new Promise((r) => setTimeout(r, ms));
}

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'Successfully completed the request', data, error: {} };
}

function err(message: string): ApiResponse<never> {
  return { success: false, message, data: {}, error: { explanation: message } };
}

function explanationFragments(body: unknown): string[] {
  const out: string[] = [];
  if (!body || typeof body !== 'object') return out;
  const b = body as Record<string, unknown>;
  const e = b.error;

  if (e && typeof e === 'object') {
    const ex = (e as { explanation?: unknown }).explanation;
    if (Array.isArray(ex)) {
      for (const item of ex) {
        const text = typeof item === 'string' ? item.trim() : String(item ?? '').trim();
        if (text) out.push(text);
      }
    } else if (typeof ex === 'string' && ex.trim()) {
      out.push(ex.trim());
    }
  } else if (typeof e === 'string' && e.trim()) {
    out.push(e.trim());
  }

  // Only fall back to the envelope message when no explanation was supplied;
  // otherwise it duplicates information already present.
  if (out.length === 0 && typeof b.message === 'string' && b.message.trim()) {
    out.push(b.message.trim());
  }
  return out;
}

/** Join collected fragments into one display string, dropping duplicates. */
function joinMessages(fragments: string[]): string {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const fragment of fragments) {
    if (!fragment || seen.has(fragment)) continue;
    seen.add(fragment);
    unique.push(fragment);
  }
  return unique.join('; ');
}

export const SERVER_AWAY = 'The server is waking up. Please try again in a few seconds.';
export const OFFLINE = 'You seem to be offline. Check your internet connection and try again.';

/** When the backend is down or restarting. Visitors get a simple message, the details are in the console. */
function serverAway(details: string): ApiResponse<never> {
  console.warn(details);
  return err(navigator.onLine === false ? OFFLINE : SERVER_AWAY);
}

/** Sent with true while pages wait for the server, and with false when it is back. */
export const SERVER_WAITING = 'skyhaven-server-waiting';
const RETRY_MS = 4000;
const MAX_WAIT_MS = 90000;
let waitingRequests = 0;

function setWaiting(change: 1 | -1) {
  waitingRequests += change;
  window.dispatchEvent(new CustomEvent(SERVER_WAITING, { detail: waitingRequests > 0 }));
}

/**
 * Reading data waits for a server that is starting, and then goes on. Everything that changes data
 * is sent only once, and the visitor decides if it should be tried again.
 */
async function request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
  let res = await send<T>(path, options);
  const isRead = (options.method ?? 'GET') === 'GET';
  if (!isRead || res.success || res.message !== SERVER_AWAY) return res;

  setWaiting(1);
  const end = Date.now() + MAX_WAIT_MS;
  while (!res.success && res.message === SERVER_AWAY && Date.now() < end) {
    await delay(RETRY_MS);
    res = await send<T>(path, options);
  }
  setWaiting(-1);
  return res;
}

async function send<T>(path: string, options: RequestInit): Promise<ApiResponse<T>> {
  const base = getApiBase();
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token && !headers['x-access-token']) headers['x-access-token'] = token;

  let res: Response;
  try {
    res = await fetch(`${base}${path}`, { ...options, headers });
  } catch {
    return serverAway(`Unable to reach the backend at ${base || '(no base URL configured)'}`);
  }

  // The login is over or the demo account was removed, so do not keep showing the user as logged in
  if (res.status === 401 && token) {
    setToken(null);
    setStoredUser(null);
    window.dispatchEvent(new Event(SESSION_ENDED));
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return serverAway(`The backend at ${base} sent a response that is not valid JSON (HTTP status ${res.status})`);
  }

  const envelope = body && typeof body === 'object' ? (body as { success?: unknown }) : undefined;
  const flag = typeof envelope?.success === 'boolean' ? (envelope.success as boolean) : undefined;
  const succeeded = flag === undefined ? res.ok : flag;

  if (succeeded) return body as ApiResponse<T>;

  const fragments = explanationFragments(body);
  // the gateway works, but a service behind it does not
  if ([502, 503, 504].includes(res.status)) return serverAway(`HTTP status ${res.status}: ${joinMessages(fragments)}`);
  if (fragments.length === 0) fragments.push('Something went wrong. Please try again.');

  return {
    success: false,
    message: joinMessages(fragments),
    data: {},
    error: body,
  } as ApiResponse<never>;
}

function matchesQuery(f: Flight, query: FlightQuery): boolean {
  if (f.status === 'cancelled' && !query.includeCancelled) return false;
  if (query.trips) {
    const [dep, arr] = query.trips.split('-');
    if (dep && f.departureAirportId !== dep) return false;
    if (arr && f.arrivalAirportId !== arr) return false;
  }
  if (query.price) {
    const [min, max] = query.price.split('-');
    const lo = Number(min);
    const hi = max ? Number(max) : lo;
    if (!isNaN(lo) && f.price < lo) return false;
    if (!isNaN(hi) && f.price > hi) return false;
  }
  if (query.travelers && f.totalSeats < Number(query.travelers)) return false;
  if (query.tripDate) {
    const day = new Date(query.tripDate);
    const fd = new Date(f.departureTime);
    if (day.toDateString() !== fd.toDateString()) return false;
  }
  return true;
}

function sortFlights(flights: Flight[], sort?: string): Flight[] {
  if (!sort) return flights;
  const copy = [...flights];
  const params = sort.split(',');
  for (const param of params) {
    const [field, dir] = param.split('_');
    copy.sort((a, b) => {
      let av: number | string = 0;
      let bv: number | string = 0;
      if (field === 'price') { av = a.price; bv = b.price; }
      else if (field === 'departureTime') { av = new Date(a.departureTime).getTime(); bv = new Date(b.departureTime).getTime(); }
      else if (field === 'arrivalTime') { av = new Date(a.arrivalTime).getTime(); bv = new Date(b.arrivalTime).getTime(); }
      if (av < bv) return dir === 'DESC' ? 1 : -1;
      if (av > bv) return dir === 'DESC' ? -1 : 0;
      return 0;
    });
  }
  return copy;
}

export const api = {
  async signup(email: string, password: string): Promise<ApiResponse<AuthUser>> {
    if (isDemoMode()) {
      await delay();
      const user: AuthUser = { id: Math.floor(Math.random() * 10000), email, roles: ['customer'] };
      setToken(demoToken);
      setStoredUser(user);
      return ok(user);
    }
    const res = await request<AuthResponseData>('/api/v1/user/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!res.success) return res;
    return { ...res, data: persistIdentity(res.data) };
  },

  async signin(email: string, password: string): Promise<ApiResponse<AuthUser>> {
    if (isDemoMode()) {
      await delay();
      if (email === demoUser.email && password === 'password') {
        setToken(demoToken);
        setStoredUser(demoUser);
        return ok(demoUser);
      }
      return err('Invalid email or password. Try traveler@skyhaven.com / password');
    }
    const res = await request<AuthResponseData>('/api/v1/user/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!res.success) return res;
    return { ...res, data: persistIdentity(res.data) };
  },

  /** Opens a temporary account, so visitors can try everything without sign up. */
  async startDemo(): Promise<ApiResponse<AuthUser>> {
    if (isDemoMode()) {
      await delay();
      setToken(demoToken);
      setStoredUser(demoUser);
      return ok(demoUser);
    }
    const res = await request<AuthResponseData>('/api/v1/user/demo', { method: 'POST' });
    if (!res.success) return res;
    return { ...res, data: persistIdentity(res.data) };
  },

  async signout() {
    setToken(null);
    setStoredUser(null);
  },

  async getFlights(query: FlightQuery = {}): Promise<ApiResponse<Flight[]>> {
    if (isDemoMode()) {
      await delay(500);
      const matched = demoFlights.filter((f) => matchesQuery(f, query));
      return ok(sortFlights(matched, query.sort));
    }
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) params.append(k, String(v));
    });
    return request<Flight[]>(`/flightsService/api/v1/flights${params.toString() ? '?' + params : ''}`);
  },

  async getFlight(id: number): Promise<ApiResponse<Flight>> {
    if (isDemoMode()) {
      await delay(300);
      const f = demoFlights.find((x) => x.id === id);
      return f ? ok(f) : err('Flight not found');
    }
    return request<Flight>(`/flightsService/api/v1/flights/${id}`);
  },

  async createFlight(data: Partial<Flight>): Promise<ApiResponse<Flight>> {
    if (isDemoMode()) {
      await delay();
      const f: Flight = {
        id: Math.floor(Math.random() * 10000),
        flightNumber: data.flightNumber ?? '',
        airplaneId: Number(data.airplaneId),
        departureAirportId: data.departureAirportId ?? '',
        arrivalAirportId: data.arrivalAirportId ?? '',
        departureTime: data.departureTime ?? '',
        arrivalTime: data.arrivalTime ?? '',
        price: Number(data.price),
        boardingGate: data.boardingGate ?? '',
        totalSeats: Number(data.totalSeats),
        airplaneDetails: demoAirplanes.find((a) => a.id === Number(data.airplaneId)),
        departureAirport: demoAirports.find((a) => a.code === data.departureAirportId),
        arrivalAirport: demoAirports.find((a) => a.code === data.arrivalAirportId),
      };
      demoFlights.unshift(f);
      return ok(f);
    }
    return request<Flight>('/flightsService/api/v1/flights', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateFlight(id: number, data: { price: number; boardingGate: string }): Promise<ApiResponse<Flight>> {
    if (isDemoMode()) {
      await delay();
      const f = demoFlights.find((x) => x.id === id);
      return f ? ok(Object.assign(f, data)) : err('Flight not found');
    }
    return request<Flight>(`/flightsService/api/v1/flights/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
  },

  async cancelFlight(id: number): Promise<ApiResponse<Flight & { cancelledBookings: number }>> {
    if (isDemoMode()) {
      await delay();
      const f = demoFlights.find((x) => x.id === id);
      if (!f) return err('Flight not found');
      f.status = 'cancelled';
      const active = demoBookings.filter((b) => b.flightId === id && b.status !== 'cancelled');
      active.forEach((b) => { b.status = 'cancelled'; });
      return ok({ ...f, cancelledBookings: active.length });
    }
    return request<Flight & { cancelledBookings: number }>(`/flightsService/api/v1/flights/${id}/cancel`, { method: 'POST' });
  },

  async getAirports(): Promise<ApiResponse<Airport[]>> {
    if (isDemoMode()) {
      await delay(250);
      return ok(demoAirports);
    }
    return request<Airport[]>('/flightsService/api/v1/airports');
  },

  async getAirplanes(): Promise<ApiResponse<Airplane[]>> {
    if (isDemoMode()) {
      await delay(250);
      return ok(demoAirplanes);
    }
    return request<Airplane[]>('/flightsService/api/v1/airplanes');
  },

  async createAirplane(data: Partial<Airplane>): Promise<ApiResponse<Airplane>> {
    if (isDemoMode()) {
      await delay();
      const a: Airplane = { id: Math.floor(Math.random() * 10000), modelNumber: data.modelNumber ?? '', capacity: Number(data.capacity) };
      demoAirplanes.push(a);
      return ok(a);
    }
    return request<Airplane>('/flightsService/api/v1/airplanes', { method: 'POST', body: JSON.stringify(data) });
  },

  async deleteAirplane(id: number): Promise<ApiResponse<Airplane>> {
    if (isDemoMode()) {
      await delay(200);
      const i = demoAirplanes.findIndex((a) => a.id === id);
      if (i >= 0) demoAirplanes.splice(i, 1);
      return ok({} as Airplane);
    }
    return request<Airplane>(`/flightsService/api/v1/airplanes/${id}`, { method: 'DELETE' });
  },

  async createAirport(data: Partial<Airport>): Promise<ApiResponse<Airport>> {
    if (isDemoMode()) {
      await delay();
      const a: Airport = { id: Math.floor(Math.random() * 10000), name: data.name ?? '', code: data.code ?? '', address: data.address ?? '', cityId: Number(data.cityId) };
      demoAirports.push(a);
      return ok(a);
    }
    return request<Airport>('/flightsService/api/v1/airports', { method: 'POST', body: JSON.stringify(data) });
  },

  async deleteAirport(id: number): Promise<ApiResponse<Airport>> {
    if (isDemoMode()) {
      await delay(200);
      const i = demoAirports.findIndex((a) => a.id === id);
      if (i >= 0) demoAirports.splice(i, 1);
      return ok({} as Airport);
    }
    return request<Airport>(`/flightsService/api/v1/airports/${id}`, { method: 'DELETE' });
  },

  async getCities(): Promise<ApiResponse<City[]>> {
    if (isDemoMode()) {
      await delay(250);
      return ok(demoCities);
    }
    return request<City[]>('/flightsService/api/v1/cities');
  },

  async createCity(name: string): Promise<ApiResponse<City>> {
    if (isDemoMode()) {
      await delay();
      const c: City = { id: Math.floor(Math.random() * 10000), name };
      demoCities.push(c);
      return ok(c);
    }
    return request<City>('/flightsService/api/v1/cities', { method: 'POST', body: JSON.stringify({ name }) });
  },

  async deleteCity(id: number): Promise<ApiResponse<City>> {
    if (isDemoMode()) {
      await delay(200);
      const i = demoCities.findIndex((c) => c.id === id);
      if (i >= 0) demoCities.splice(i, 1);
      return ok({} as City);
    }
    return request<City>(`/flightsService/api/v1/cities/${id}`, { method: 'DELETE' });
  },

  async createBooking(flightId: number, noOfSeats: number): Promise<ApiResponse<Booking>> {
    if (isDemoMode()) {
      await delay(600);
      const flight = demoFlights.find((f) => f.id === flightId);
      if (!flight) return err('Flight not found');
      if (noOfSeats > flight.totalSeats) return err('Not enough seats available');
      flight.totalSeats -= noOfSeats;
      const b: Booking = {
        id: Math.floor(Math.random() * 10000),
        flightId,
        userId: getStoredUser()?.id ?? 0,
        status: 'initiated',
        noOfSeats,
        totalCost: noOfSeats * flight.price,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        flight,
      };
      demoBookings.unshift(b);
      return ok(b);
    }
    return request<Booking>('/bookingService/api/v1/bookings', {
      method: 'POST',
      body: JSON.stringify({ flightId, noOfSeats }),
    });
  },

  async makePayment(
    bookingId: number,
    totalCost: number,
    idempotencyKey: string,
  ): Promise<ApiResponse<Booking>> {
    if (isDemoMode()) {
      await delay(700);
      const b = demoBookings.find((x) => x.id === bookingId);
      if (!b) return err('Booking not found');
      if (b.status === 'cancelled') return err('The booking has expired');
      b.status = 'booked';
      b.updatedAt = new Date().toISOString();
      return ok(b);
    }
    return request<Booking>('/bookingService/api/v1/bookings/payments', {
      method: 'POST',
      headers: { 'x-idempotency-key': idempotencyKey },
      body: JSON.stringify({ totalCost, bookingId }),
    });
  },

  async cancelBooking(bookingId: number): Promise<ApiResponse<Booking>> {
    if (isDemoMode()) {
      await delay(400);
      const b = demoBookings.find((x) => x.id === bookingId);
      if (!b) return err('Booking not found');
      b.status = 'cancelled';
      return ok(b);
    }
    return request<Booking>(`/bookingService/api/v1/bookings/${bookingId}/cancel`, { method: 'POST' });
  },

  async getBookings(): Promise<ApiResponse<Booking[]>> {
    if (isDemoMode()) {
      await delay(400);
      return ok(demoBookings.filter((b) => b.userId === getStoredUser()?.id));
    }
    return request<Booking[]>('/bookingService/api/v1/bookings');
  },

  async addRole(id: number, role: string): Promise<ApiResponse<AuthUser>> {
    if (isDemoMode()) {
      await delay();
      return ok({ id, email: '', roles: [role] });
    }
    return request<AuthUser>('/api/v1/user/role', {
      method: 'POST',
      body: JSON.stringify({ id, role }),
    });
  },
};
