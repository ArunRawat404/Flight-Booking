import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api, setStoredUser, setToken } from '@/lib/api';
import { AuthProvider } from '@/lib/auth';
import { AdminPage } from '@/pages/AdminPage';
import type { ApiResponse, Flight } from '@/types';

const success = <T,>(data: T) => ({ success: true, message: '', data, error: {} }) as ApiResponse<T>;
const failure = (message: string) => ({ success: false, message, data: {}, error: {} }) as ApiResponse<never>;

function flight(id: number, changes: Partial<Flight> = {}): Flight {
  const departure = Date.now() + 48 * 60 * 60 * 1000;
  return {
    id, flightNumber: `SKY-${id}`, airplaneId: 1, departureAirportId: 'DEL', arrivalAirportId: 'BOM',
    departureTime: new Date(departure).toISOString(), arrivalTime: new Date(departure + 7200000).toISOString(),
    price: 4000, boardingGate: 'A1', totalSeats: 50, status: 'scheduled', ...changes,
  } as Flight;
}

async function open(flights: Flight[]) {
  vi.spyOn(api, 'getFlights').mockResolvedValue(success(flights));
  vi.spyOn(api, 'getAirplanes').mockResolvedValue(success([]));
  vi.spyOn(api, 'getAirports').mockResolvedValue(success([]));
  render(<AuthProvider><AdminPage /></AuthProvider>);
  return within((await screen.findByText(`SKY-${flights[0].id}`)).closest('tr')!);
}

beforeEach(() => {
  setToken('token');
  setStoredUser({ id: 1, email: 'admin@example.com', roles: ['admin'] });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('flights in admin page', () => {
  it('saves a new price and gate', async () => {
    const row = await open([flight(1)]);
    const update = vi.spyOn(api, 'updateFlight').mockResolvedValue(success(flight(1, { price: 5500, boardingGate: 'C7' })));

    await userEvent.click(row.getByText('Edit'));
    await userEvent.clear(row.getByLabelText('Price'));
    await userEvent.type(row.getByLabelText('Price'), '5500');
    await userEvent.clear(row.getByLabelText('Boarding gate'));
    await userEvent.type(row.getByLabelText('Boarding gate'), 'C7');
    await userEvent.click(row.getByText('Save'));

    expect(update).toHaveBeenCalledWith(1, { price: 5500, boardingGate: 'C7' });
    expect(await row.findByText('C7')).toBeTruthy();
  });

  it('cancels a flight only after confirming', async () => {
    const row = await open([flight(1)]);
    const cancel = vi.spyOn(api, 'cancelFlight').mockResolvedValue(success({ ...flight(1), cancelledBookings: 3 }));

    await userEvent.click(row.getByText('Cancel flight'));
    expect(cancel).not.toHaveBeenCalled();
    await userEvent.click(row.getByText('Yes, cancel'));

    expect(cancel).toHaveBeenCalledWith(1);
    expect(await row.findByText('Cancelled')).toBeTruthy();
    expect(row.queryByText('Edit')).toBeNull();
  });

  it('shows the error and keeps the flight when it fails', async () => {
    const row = await open([flight(1)]);
    vi.spyOn(api, 'cancelFlight').mockResolvedValue(failure('Flight service is down'));

    await userEvent.click(row.getByText('Cancel flight'));
    await userEvent.click(row.getByText('Yes, cancel'));

    expect(await screen.findByText('Flight service is down')).toBeTruthy();
    expect(row.queryByText('Cancelled')).toBeNull();
  });

  it('has no buttons for a flight that already left', async () => {
    const row = await open([flight(1, { departureTime: '2020-01-01T09:00:00Z' })]);
    expect(row.queryByText('Edit')).toBeNull();
    expect(row.queryByText('Cancel flight')).toBeNull();
  });
});
