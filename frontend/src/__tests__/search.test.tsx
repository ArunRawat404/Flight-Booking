import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { api } from '@/lib/api';
import { HoldTimer } from '@/components/HoldTimer';
import type { Airport, ApiResponse, Flight } from '@/types';

const success = <T,>(data: T) => ({ success: true, message: '', data, error: {} }) as ApiResponse<T>;
const day = (offset: number) => new Date(Date.now() + offset * 86400000).toLocaleDateString('en-CA');

const CITIES = [{ id: 1, name: 'Delhi' }, { id: 2, name: 'Mumbai' }, { id: 3, name: 'Chennai' }];
const AIRPORTS = [
  { id: 1, code: 'DEL', name: 'Indira Gandhi', cityId: 1 },
  { id: 2, code: 'BOM', name: 'Shivaji Maharaj', cityId: 2 },
  { id: 3, code: 'MAA', name: 'Chennai Airport', cityId: 3 },
] as Airport[];

function flight(id: number, offset: number, hour: number, price: number, minutes = 120): Flight {
  const departure = new Date(`${day(offset)}T${String(hour).padStart(2, '0')}:00`);
  return {
    id, flightNumber: `SKY-${id}`, airplaneId: 1, departureAirportId: 'DEL', arrivalAirportId: 'BOM', price,
    departureTime: departure.toISOString(), arrivalTime: new Date(departure.getTime() + minutes * 60000).toISOString(),
    boardingGate: 'A1', totalSeats: 50,
  } as Flight;
}

const FLIGHTS = [flight(1, 1, 7, 5000), flight(2, 1, 20, 4000, 150), flight(3, 2, 9, 3000)];
let search: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.spyOn(api, 'getAirports').mockResolvedValue(success(AIRPORTS));
  vi.spyOn(api, 'getCities').mockResolvedValue(success(CITIES));
  search = vi.spyOn(api, 'getFlights').mockResolvedValue(success(FLIGHTS));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  window.location.hash = '';
});

const results = () => screen.getAllByRole('article').map((card) => within(card).getByText(/^SKY-/).textContent);

async function openSearch() {
  window.location.hash = `/search?from=DEL&to=BOM&date=${day(1)}`;
  render(<App />);
  await screen.findByText('SKY-1');
}

describe('search page', () => {
  it('shows the cheapest first and marks the cheapest and the fastest', async () => {
    await openSearch();
    expect(results()).toEqual(['SKY-2', 'SKY-1']);
    const [cheap, fast] = screen.getAllByRole('article');
    expect(within(cheap).getByText('Cheapest')).toBeTruthy();
    expect(within(fast).getByText('Fastest')).toBeTruthy();
  });

  it('changes the day without asking the server again', async () => {
    await openSearch();
    const prices = screen.getByRole('group', { name: 'Lowest price per day' });
    await userEvent.click(within(prices).getByText('₹3,000'));
    await waitFor(() => expect(results()).toEqual(['SKY-3']));
    expect(search).toHaveBeenCalledTimes(1);
  });

  it('filters by time of day and can be reset', async () => {
    await openSearch();
    await userEvent.click(screen.getByRole('button', { name: 'Before noon' }));
    expect(results()).toEqual(['SKY-1']);
    await userEvent.click(screen.getByRole('button', { name: 'Noon to 6 pm' }));
    await userEvent.click(screen.getByRole('button', { name: 'Show all times' }));
    expect(results()).toHaveLength(2);
  });

  it('picks an airport with the keyboard and never offers the same city twice', async () => {
    await openSearch();
    const to = await screen.findByRole('combobox', { name: 'To' });
    await userEvent.click(to);
    expect(screen.queryByRole('option', { name: /Delhi/ })).toBeNull();
    await userEvent.type(to, 'chen{Enter}');
    await waitFor(() => expect(window.location.hash).toContain('to=MAA'));
  });
});

describe('HoldTimer', () => {
  it('counts down and says once when the time is over', () => {
    vi.useFakeTimers();
    const onEnd = vi.fn();
    render(<HoldTimer since={new Date(Date.now() - 4 * 60000).toISOString()} onEnd={onEnd} />);
    expect(screen.getByRole('timer').textContent).toBe('1:00');
    act(() => { vi.advanceTimersByTime(30000); });
    expect(screen.getByRole('timer').textContent).toBe('0:30');
    act(() => { vi.advanceTimersByTime(60000); });
    expect(screen.getByRole('timer').textContent).toBe('0:00');
    expect(onEnd).toHaveBeenCalledTimes(1);
    fireEvent.click(document.body);
  });
});
