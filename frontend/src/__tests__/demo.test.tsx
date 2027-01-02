import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '@/App';
import { api, getToken, setApiBase } from '@/lib/api';
import { markStepDone } from '@/lib/demoSteps';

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
    expect(screen.getAllByRole('link', { name: 'Admin' }).length).toBeGreaterThan(0);
  });

  it('opens the page of a step and closes the list of the phone view', async () => {
    fakeBackend(() => reply({ success: true, data: DEMO, error: {} }, 201));
    render(<App />);
    await userEvent.click(await screen.findByText('Try the demo, no sign up'));

    const guide = within(await screen.findByLabelText('Demo guide'));
    const toggle = guide.getByRole('button', { name: /Next: Book a flight/ });
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    await userEvent.click(guide.getByRole('link', { name: /Cancel a trip/ }));

    await waitFor(() => expect(window.location.hash).toBe('#/bookings'));
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('ticks finished steps and points to the next one', async () => {
    fakeBackend(() => reply({ success: true, data: DEMO, error: {} }, 201));
    render(<App />);
    await userEvent.click(await screen.findByText('Try the demo, no sign up'));
    const guide = within(await screen.findByLabelText('Demo guide'));
    const nextStep = () => guide.getAllByRole('link').find((a) => a.getAttribute('aria-current') === 'step')?.textContent;
    expect(nextStep()).toContain('Book a flight');

    act(() => markStepDone('book'));
    expect(guide.getByText('1 of 3')).toBeTruthy();
    expect(guide.getByRole('link', { name: /Book a flight, done/ })).toBeTruthy();
    expect(nextStep()).toContain('Cancel a trip');

    act(() => { markStepDone('cancel'); markStepDone('admin'); });
    expect(nextStep()).toBeUndefined();
    expect(guide.getByRole('link', { name: /see the code/ })).toBeTruthy();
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
