import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SERVER_WAITING } from '@/lib/api';

/** Small note while the pages wait for a server that is starting. They continue by themselves. */
export function ServerNotice() {
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const update = (e: Event) => setWaiting((e as CustomEvent<boolean>).detail);
    window.addEventListener(SERVER_WAITING, update);
    return () => window.removeEventListener(SERVER_WAITING, update);
  }, []);

  return (
    <div role="status" className="no-print pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
      {waiting && (
        <p className="flex animate-fade-up items-center gap-3 rounded-lg bg-ink-950 px-4 py-3 text-base text-white shadow-ticket">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-marigold-300" aria-hidden="true" />
          The server is waking up. This can take a minute, the page continues by itself.
        </p>
      )}
    </div>
  );
}
