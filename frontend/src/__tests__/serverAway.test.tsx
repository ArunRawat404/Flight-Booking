import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { api, OFFLINE, SERVER_AWAY, setApiBase } from '@/lib/api';
import { ServerNotice } from '@/components/ServerNotice';

const reply = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as Response;
const answer = (response: () => Promise<Response>) => vi.spyOn(globalThis, 'fetch').mockImplementation(response);

beforeEach(() => {
  setApiBase('http://api.test');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('messages when the server does not answer', () => {
  it.each([
    ['nothing answers', async () => { throw new TypeError('Failed to fetch'); }],
    ['the host sends its own error page', async () => ({ ok: false, status: 503, json: async () => { throw new SyntaxError('<'); } }) as unknown as Response],
    ['a service behind the gateway is down', async () => reply({ success: false, error: { explanation: 'Flight Service is unreachable at http://127.0.0.1:3000 (ECONNREFUSED)' } }, 502)],
  ])('is simple and without addresses when %s', async (_, response) => {
    answer(response);
    expect((await api.signin('a@example.com', 'secret')).message).toBe(SERVER_AWAY);
  });

  it('tells the visitor when their own internet is off', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    answer(async () => { throw new TypeError('Failed to fetch'); });
    expect((await api.getCities()).message).toBe(OFFLINE);
  });

  it('shows only the reason for other errors, not the status', async () => {
    answer(async () => reply({ success: false, error: { explanation: 'Invalid email or password' } }, 401));
    expect((await api.signin('a@example.com', 'wrong')).message).toBe('Invalid email or password');
  });
});

describe('reading data while the server wakes up', () => {
  it('waits with a notice, then goes on', async () => {
    vi.useFakeTimers();
    let awake = false;
    answer(async () => {
      if (!awake) throw new TypeError('Failed to fetch');
      return reply({ success: true, data: [{ id: 1, name: 'Delhi' }], error: {} });
    });
    render(<ServerNotice />);
    const cities = api.getCities();
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(screen.getByText(/The server is waking up/)).toBeTruthy();

    awake = true;
    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect((await cities).data).toEqual([{ id: 1, name: 'Delhi' }]);
    expect(screen.queryByText(/The server is waking up/)).toBeNull();
  });

  it('gives up after a while', async () => {
    vi.useFakeTimers();
    answer(async () => { throw new TypeError('Failed to fetch'); });
    const cities = api.getCities();
    await vi.advanceTimersByTimeAsync(100000);
    expect((await cities).message).toBe(SERVER_AWAY);
  });

  it('never repeats a request which changes data', async () => {
    const fetch = answer(async () => { throw new TypeError('Failed to fetch'); });
    await api.createBooking(1, 1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
