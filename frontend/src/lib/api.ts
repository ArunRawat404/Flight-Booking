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

export function getApiBase(): string {
  return localStorage.getItem(API_KEY) ?? '';
}

export function setApiBase(url: string) {
  if (url.trim()) localStorage.setItem(API_KEY, url.trim().replace(/\/$/, ''));
  else localStorage.removeItem(API_KEY);
}

export function isDemoMode(): boolean {
  return !getApiBase();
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

function delay(ms = 450) {
  return new Promise((r) => setTimeout(r, ms));
}

function ok<T>(data: T): ApiResponse<T> {
  return { success: true, message: 'Successfully completed the request', data, error: {} };
}

function err(message: string): ApiResponse<never> {
  return { success: false, message: 'Something went wrong', data: {}, error: { explanation: message } };
}

function extractError(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>;
    const e = b.error;
    if (e && typeof e === 'object') {
      const ex = (e as { explanation?: unknown }).explanation;
      if (Array.isArray(ex)) return ex.join(', ');
      if (typeof ex === 'string') return ex;
    }
    if (typeof e === 'string') return e;
    if (typeof b.message === 'string') return b.message;
  }
  return fallback;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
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
    return err('Unable to reach the backend. Check that your API Gateway is running and the address is correct.');
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    return err(`Server returned an invalid response (status ${res.status}).`);
  }

  if (!res.ok || (body && typeof body === 'object' && (body as { success?: boolean }).success === false)) {
    return { success: false, message: extractError(body, 'Request failed'), data: {}, error: body } as ApiResponse<never>;
  }
  return body as ApiResponse<T>;
}

function matchesQuery(f: Flight, query: FlightQuery): boolean {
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
    const res = await request<AuthUser>('/api/v1/user/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.success) {
      const user = { ...res.data, roles: ['customer'] };
      setStoredUser(user);
    }
    return res;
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
    const res = await request<string>('/api/v1/user/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.success) {
      setToken(res.data);
      const user: AuthUser = { id: 0, email, roles: ['customer'] };
      setStoredUser(user);
      return ok(user);
    }
    return err(res.message);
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

  async createBooking(flightId: number, userId: number, noOfSeats: number): Promise<ApiResponse<Booking>> {
    if (isDemoMode()) {
      await delay(600);
      const flight = demoFlights.find((f) => f.id === flightId);
      if (!flight) return err('Flight not found');
      if (noOfSeats > flight.totalSeats) return err('Not enough seats available');
      flight.totalSeats -= noOfSeats;
      const b: Booking = {
        id: Math.floor(Math.random() * 10000),
        flightId,
        userId,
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
      body: JSON.stringify({ flightId, userId, noOfSeats }),
    });
  },

  async makePayment(bookingId: number, totalCost: number, userId: number): Promise<ApiResponse<Booking>> {
    if (isDemoMode()) {
      await delay(700);
      const b = demoBookings.find((x) => x.id === bookingId);
      if (!b) return err('Booking not found');
      if (b.status === 'cancelled') return err('The booking has expired');
      b.status = 'booked';
      b.updatedAt = new Date().toISOString();
      return ok(b);
    }
    const key = `kh-${bookingId}-${Date.now()}`;
    return request<Booking>('/bookingService/api/v1/bookings/payments', {
      method: 'POST',
      headers: { 'x-idempotency-key': key },
      body: JSON.stringify({ totalCost, userId, bookingId }),
    });
  },

  async getBookings(userId: number): Promise<ApiResponse<Booking[]>> {
    if (isDemoMode()) {
      await delay(400);
      return ok(demoBookings.filter((b) => b.userId === userId));
    }
    const res = await request<Booking[]>('/bookingService/api/v1/bookings');
    if (res.success) return ok(res.data.filter((b) => b.userId === userId));
    return res;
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
