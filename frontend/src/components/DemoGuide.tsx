import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Compass } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { GITHUB_URL, href } from '@/lib/links';
import { DEMO_STEP_DONE, getDoneSteps, type DemoStep } from '@/lib/demoSteps';

const STEPS: { key: DemoStep; title: string; text: string; path: string }[] = [
  { key: 'book', title: 'Book a flight', text: 'Pick one and pay, the test card is filled in.', path: '/search' },
  { key: 'cancel', title: 'Cancel a trip', text: 'You already have one paid trip to try it on.', path: '/bookings' },
  { key: 'admin', title: 'Manage flights', text: 'Add or edit a flight as admin. Cancel one to refund everyone on it.', path: '/admin' },
];

/**
 * Bar above the header for demo visitors, so they find all features quickly.
 * It has its own place (see .has-demo-guide) and never covers the page. On phones the steps open below it.
 */
export function DemoGuide() {
  const { isDemo } = useAuth();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(getDoneSteps);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  useEffect(() => {
    const update = () => setDone(getDoneSteps());
    window.addEventListener(DEMO_STEP_DONE, update);
    return () => window.removeEventListener(DEMO_STEP_DONE, update);
  }, []);

  if (!isDemo) return null;

  const next = STEPS.find((step) => !done.includes(step.key));
  const progress = `${STEPS.filter((step) => done.includes(step.key)).length} of ${STEPS.length}`;

  return (
    <aside ref={ref} aria-label="Demo guide" className="no-print fixed inset-x-0 top-0 z-[55] animate-fade-down bg-lagoon-900 text-white">
      <div className="page flex h-[var(--demo-bar)] items-center gap-6">
        <p className="hidden shrink-0 items-center gap-2.5 md:flex">
          <Compass className="h-6 w-6 text-marigold-300" aria-hidden="true" />
          <span className="font-display text-[22px] font-bold leading-none">Demo guide</span>
          <span className="text-lagoon-100">{progress}</span>
        </p>

        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex h-full w-full items-center gap-3 text-left md:hidden">
          <Compass className="h-6 w-6 shrink-0 text-marigold-300" aria-hidden="true" />
          <span className="min-w-0 leading-tight">
            <span className="block text-sm text-lagoon-100">Demo guide, {progress}</span>
            <span className="block truncate font-semibold">{next ? `Next: ${next.title}` : 'You have seen it all'}</span>
          </span>
          <ChevronDown className={`ml-auto h-6 w-6 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>

        <ol className={`${open ? 'grid' : 'hidden'} absolute inset-x-0 top-full gap-2 bg-lagoon-900 px-4 pb-4 pt-1 shadow-ticket md:static md:flex md:bg-transparent md:p-0 md:shadow-none`}>
          {STEPS.map((step, i) => {
            const isDone = done.includes(step.key);
            const isNext = step === next;
            return (
              <li key={step.key}>
                <a
                  href={href(step.path)}
                  onClick={() => setOpen(false)}
                  aria-current={isNext ? 'step' : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors md:gap-2 md:whitespace-nowrap md:py-1.5 md:pl-1.5 ${isNext ? 'bg-marigold-300 text-ink-950 hover:bg-marigold-200' : 'hover:bg-white/10'}`}
                >
                  <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[15px] font-bold ${isNext ? 'bg-ink-950 text-white' : isDone ? 'bg-success-600 text-white' : 'border-2 border-lagoon-300'}`}>
                    {isDone ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
                  </span>
                  <span>
                    <span className="font-semibold">{step.title}</span>
                    {isDone && <span className="sr-only">, done</span>}
                    <span className={`block text-sm md:hidden ${isNext ? 'text-ink-900' : 'text-lagoon-100'}`}>{step.text}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>

        {next ? (
          <p className="ml-auto hidden max-w-[40ch] text-right text-sm leading-snug text-lagoon-100 xl:block">{next.text}</p>
        ) : (
          <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="ml-auto hidden items-center gap-1.5 font-semibold underline decoration-lagoon-300 underline-offset-4 hover:decoration-white lg:inline-flex">
            You have seen it all, now see the code <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </aside>
  );
}
