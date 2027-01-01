import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from '@/App';

function seedSession(roles: string[]) {
  localStorage.setItem('skyhaven_token', 'test-token');
  localStorage.setItem(
    'skyhaven_user',
    JSON.stringify({ id: 7, email: 'user@example.com', roles })
  );
}

describe('Admin route guard', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    // `navigate()` calls `window.scrollTo`, which jsdom does not implement.
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    window.location.hash = '#/admin';
  });

  afterEach(() => {
    window.location.hash = '';
  });

  it('serves the Admin page and shows the nav entry when roles contain admin', async () => {
    seedSession(['customer', 'admin']);

    render(<App />);

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Admin' }).length).toBeGreaterThan(0);
    });
    expect(window.location.hash).toBe('#/admin');
  });

  it('redirects to home and omits the nav entry for a signed-in non-admin', async () => {
    seedSession(['customer']);

    render(<App />);

    await waitFor(() => expect(window.location.hash).toBe('#/'));
    expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
  });

  it('redirects to signin when no session is restored', async () => {
    render(<App />);

    await waitFor(() => expect(window.location.hash).toBe('#/signin?next=%2Fadmin'));
  });

  it('redirects a session whose roles value is not an array', async () => {
    localStorage.setItem('skyhaven_token', 'test-token');
    localStorage.setItem(
      'skyhaven_user',
      JSON.stringify({ id: 7, email: 'user@example.com', roles: 'admin' })
    );

    render(<App />);

    // `isRestorableSession` rejects a non-array `roles`, so there is no session
    // at all and signin is the useful destination.
    await waitFor(() => expect(window.location.hash).toBe('#/signin?next=%2Fadmin'));
  });
});
