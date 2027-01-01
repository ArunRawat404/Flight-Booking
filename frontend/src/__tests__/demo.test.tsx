import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '@/App';
import { api, getToken, setApiBase } from '@/lib/api';

const DEMO = { id: 42, email: 'demo-1@demo.invalid', roles: ['customer', 'flight_company', 'demo'], token: 'demo-token' };

function reply(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

/** Answers every call with an empty list, except the demo start. */
function fakeBackend(demo: () => Response) {
  setApiBase('http://api.test');
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) =>
    String(url).endsWith('/user/demo') ? demo() : reply({ success: true, data: [], error: {} }));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  window.location.hash = '';
});

describe('demo without sign up', () => {
  it('starts from the home page and shows the guide and admin page link', async () => {
    fakeBackend(() => reply({ success: true, data: DEMO, error: {} }, 201));
    render(<App />);

    await userEvent.click(await screen.findByText('Try the demo, no sign up'));

    await waitFor(() => expect(window.location.hash).toBe('#/search'));
    expect(getToken()).toBe('demo-token');
    expect(await screen.findByLabelText('Demo guide')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Admin' }).length).toBeGreaterThan(0);
  });

  it('closes the guide when a step is picked, so it does not cover the page', async () => {
    window.innerWidth = 1280;
    fakeBackend(() => reply({ success: true, data: DEMO, error: {} }, 201));
    render(<App />);
    await userEvent.click(await screen.findByText('Try the demo, no sign up'));

    await userEvent.click(await screen.findByText('Cancel a trip'));

    await waitFor(() => expect(window.location.hash).toBe('#/bookings'));
    expect(screen.queryByText('Cancel a trip')).toBeNull();
    expect(screen.getByText('0 of 3')).toBeTruthy();
  });

  it('shows the reason when the demo cannot start', async () => {
    fakeBackend(() => reply({ success: false, error: { explanation: 'Too many demos were started' } }, 429));
    render(<App />);

    await userEvent.click(await screen.findByText('Try the demo, no sign up'));

    expect((await screen.findByRole('alert')).textContent).toContain('Too many demos were started');
    expect(getToken()).toBeNull();
  });

  it('continues with the page the visitor came from', async () => {
    fakeBackend(() => reply({ success: true, data: DEMO, error: {} }, 201));
    window.location.hash = '/bookings';
    render(<App />);

    await waitFor(() => expect(window.location.hash).toBe('#/signin?next=%2Fbookings'));
    await userEvent.click(await screen.findByText('Try the demo'));

    await waitFor(() => expect(window.location.hash).toBe('#/bookings'));
  });

  it('logs out when the account does not exist anymore', async () => {
    const fetch = fakeBackend(() => reply({ success: true, data: DEMO, error: {} }, 201));
    render(<App />);
    await userEvent.click(await screen.findByText('Try the demo, no sign up'));
    await screen.findByLabelText('Demo guide');

    fetch.mockResolvedValue(reply({ success: false, error: { explanation: 'The access token is invalid' } }, 401));
    await api.getBookings();

    await waitFor(() => expect(screen.queryByLabelText('Demo guide')).toBeNull());
    expect(getToken()).toBeNull();
  });
});
