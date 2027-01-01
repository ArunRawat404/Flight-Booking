import { useCallback, useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { isDemoMode } from '@/lib/api';
import { useNavigate } from '@/lib/router';

export function DemoBanner() {
  const nav = useNavigate();
  const readDemoMode = useCallback(() => isDemoMode(), []);
  const [demo, setDemo] = useState(readDemoMode);

  useEffect(() => {
    const sync = () => setDemo(readDemoMode());

    window.addEventListener('hashchange', sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, [readDemoMode]);

  if (!demo) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="demo-banner"
      className="fixed bottom-0 inset-x-0 z-[60] border-t border-marigold-300 bg-marigold-100 text-marigold-800 shadow-[0_-1px_6px_rgba(10,22,40,0.08)]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center">
        <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
        <p className="text-sm">
          <span className="font-semibold">Demo data.</span>{' '}
          No backend is connected, so everything you see is sample data and nothing is saved.
        </p>
        <button
          onClick={() => nav('/settings')}
          className="text-sm font-semibold underline underline-offset-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-marigold-700"
        >
          Connect your backend in Settings
        </button>
      </div>
    </div>
  );
}
