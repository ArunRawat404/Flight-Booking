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
