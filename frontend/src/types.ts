export interface Airport {
  id: number;
  name: string;
  code: string;
  address: string;
  cityId: number;
  city?: City;
}

export interface City {
  id: number;
  name: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Airplane {
  id: number;
  modelNumber: string;
  capacity: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Flight {
  id: number;
  flightNumber: string;
  airplaneId: number;
  departureAirportId: string;
  arrivalAirportId: string;
  arrivalTime: string;
  departureTime: string;
  price: number;
  boardingGate: string;
  totalSeats: number;
  airplaneDetails?: Airplane;
  departureAirport?: Airport;
  arrivalAirport?: Airport;
  createdAt?: string;
  updatedAt?: string;
  status?: 'scheduled' | 'cancelled';
  /** Set for a flight added by a demo user, only that user can see it. */
  demoUserId?: number | null;
}

export type BookingStatus = 'booked' | 'initiated' | 'pending' | 'cancelled';

export interface Booking {
  id: number;
  flightId: number;
  userId: number;
  status: BookingStatus;
  noOfSeats: number;
  totalCost: number;
  createdAt?: string;
  updatedAt?: string;
  flight?: Flight;
  /** Null when the booking was never paid. */
  payment?: { status: 'paid' | 'refunded' } | null;
}

export interface AuthUser {
  id: number;
  email: string;
  roles?: string[];
}

export interface ApiSuccess<T> {
  success: true;
  message: string;
  data: T;
  error: unknown;
}

export interface ApiError {
  success: false;
  message: string;
  data: unknown;
  error: { explanation?: string[] | string; statusCode?: number } | string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface FlightQuery {
  trips?: string;
  price?: string;
  travelers?: number;
  tripDate?: string;
  sort?: string;
  includeCancelled?: boolean;
}
