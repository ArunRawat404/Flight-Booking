import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DemoBanner } from '@/components/DemoBanner';

describe('DemoBanner', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  it('renders a persistent status region while no base URL is configured', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');

    render(<DemoBanner />);

    const banner = screen.getByRole('status');
    expect(banner).not.toBeNull();
    // Meaning is in the text, not only in the colour.
    expect(banner.textContent).toContain('Demo data');
    expect(banner.textContent).toContain('No backend is connected');
    expect(screen.getByRole('button', { name: /Settings/i })).not.toBeNull();
  });

  it('is hidden when the environment supplies a base URL', () => {
    vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:5000');

    render(<DemoBanner />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('is hidden when a stored override supplies a base URL', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    localStorage.setItem('skyhaven_api_base', 'http://localhost:5000');

    render(<DemoBanner />);

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('treats a whitespace-only override as not configured', () => {
    vi.stubEnv('VITE_API_BASE_URL', '');
    localStorage.setItem('skyhaven_api_base', '   ');

    render(<DemoBanner />);

    expect(screen.getByRole('status')).not.toBeNull();
  });
});
