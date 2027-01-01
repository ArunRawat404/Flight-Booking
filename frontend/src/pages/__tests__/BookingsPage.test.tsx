import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api, setStoredUser, setToken } from '@/lib/api';
import { AuthProvider } from '@/lib/auth';
import { BookingsPage } from '@/pages/BookingsPage';
import type { ApiResponse, Booking } from '@/types';

const HOUR = 60 * 60 * 1000;

function booking(id: number, status: Booking['status'], hoursToFlight: number): Booking {
  const departureTime = new Date(Date.now() + hoursToFlight * HOUR).toISOString();
  return {
    id, flightId: id, userId: 7, status, noOfSeats: 1, totalCost: 4000,
    createdAt: departureTime, updatedAt: departureTime,
    flight: {
      id, flightNumber: `SKY-${id}`, airplaneId: 1, departureAirportId: 'DEL', arrivalAirportId: 'BOM',
      departureTime, arrivalTime: new Date(Date.now() + (hoursToFlight + 2) * HOUR).toISOString(),
      price: 4000, boardingGate: 'A1', totalSeats: 50,
    },
  } as Booking;
}

const success = <T,>(data: T) => ({ success: true, message: '', data, error: {} }) as ApiResponse<T>;

function open(bookings: Booking[]) {
  vi.spyOn(api, 'getBookings').mockResolvedValue(success(bookings));
  render(<AuthProvider><BookingsPage /></AuthProvider>);
}

beforeEach(() => {
  setToken('token');
  setStoredUser({ id: 7, email: 'user@example.com', roles: ['customer'] });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('BookingsPage', () => {
  it('cancels only after the user confirms', async () => {
    open([{ ...booking(1, 'booked', 48), payment: { status: 'paid' } }]);
    const cancel = vi.spyOn(api, 'cancelBooking').mockResolvedValue(success({ ...booking(1, 'cancelled', 48), flight: undefined }));

    await userEvent.click(await screen.findByText('Cancel booking'));
    expect(cancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('Yes, cancel'));

    await waitFor(() => expect(screen.getByText('Past')).toBeTruthy());
    expect(cancel).toHaveBeenCalledWith(1);
    expect(screen.queryByText('Upcoming')).toBeNull();
    expect(screen.getByText('Refunded')).toBeTruthy();
    expect(screen.getByText('SKY-1')).toBeTruthy();
  });

  it('shows the reason when it cannot be cancelled', async () => {
    open([booking(1, 'booked', 48)]);
    vi.spyOn(api, 'cancelBooking').mockResolvedValue({ success: false, message: 'This flight has already left', data: {}, error: {} } as ApiResponse<Booking>);

    await userEvent.click(await screen.findByText('Cancel booking'));
    await userEvent.click(screen.getByText('Yes, cancel'));

    expect(await screen.findByText('This flight has already left')).toBeTruthy();
    expect(screen.getByText('Upcoming')).toBeTruthy();
  });

  it('lists a finished flight under past trips without a cancel button', async () => {
    open([booking(1, 'booked', -5)]);

    expect(await screen.findByText('Past')).toBeTruthy();
    expect(screen.queryByText('Cancel booking')).toBeNull();
  });
});
