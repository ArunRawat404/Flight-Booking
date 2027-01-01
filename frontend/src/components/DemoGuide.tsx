import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Circle, Compass } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useNavigate } from '@/lib/router';
import { DEMO_STEP_DONE, getDoneSteps, type DemoStep } from '@/lib/demoSteps';

const STEPS: { key: DemoStep; title: string; text: string; path: string }[] = [
  { key: 'book', title: 'Book a flight', text: 'Pick one and pay, the test card is filled in.', path: '/search' },
  { key: 'cancel', title: 'Cancel a trip', text: 'You already have one paid trip to try it on.', path: '/bookings' },
  { key: 'admin', title: 'Manage flights as admin', text: 'Add or edit a flight. Cancel one to refund everyone on it.', path: '/admin' },
];

/** Small checklist for demo visitors, so they find all features quickly. */
export function DemoGuide() {
  const { isDemo } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(getDoneSteps);
  const ref = useRef<HTMLElement>(null);

  // it is above the page, so get out of the way as soon as the visitor clicks somewhere else
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  useEffect(() => {
    const update = () => {
      const steps = getDoneSteps();
      setDone(steps);
      // open it once, when the demo starts. On a phone it would cover half of the page, so not there
      if (steps.length === 0) setOpen(window.innerWidth >= 1024);
    };
    window.addEventListener(DEMO_STEP_DONE, update);
    return () => window.removeEventListener(DEMO_STEP_DONE, update);
  }, []);

  if (!isDemo) return null;

  return (
    <aside ref={ref} aria-label="Demo guide" className={`fixed bottom-4 right-4 z-40 max-w-[calc(100vw-2rem)] panel shadow-ticket overflow-hidden ${open ? 'w-[20rem]' : ''}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-4 py-3 bg-lagoon-900 text-white text-base font-semibold"
      >
        <Compass className="w-5 h-5 text-marigold-300" aria-hidden="true" />
        Demo guide
        <span className="text-white/60 font-normal">{STEPS.filter((s) => done.includes(s.key)).length} of {STEPS.length}</span>
        <ChevronDown className={`w-4 h-4 ml-auto transition ${open ? '' : 'rotate-180'}`} />
      </button>

      {open && (
        <div className="p-2">
          {STEPS.map((step) => {
            const isDone = done.includes(step.key);
            return (
              <button key={step.key} onClick={() => { setOpen(false); nav(step.path); }} className="flex w-full items-start gap-2.5 text-left rounded-lg px-2.5 py-2 hover:bg-lagoon-50 transition">
                {isDone
                  ? <CheckCircle2 className="w-5 h-5 shrink-0 text-success-600" />
                  : <Circle className="w-5 h-5 shrink-0 text-ink-300" />}
                <span>
                  <span className={`block text-sm font-semibold ${isDone ? 'text-ink-600 line-through' : 'text-ink-900'}`}>{step.title}</span>
                  <span className="block text-sm text-ink-600">{step.text}</span>
                </span>
              </button>
            );
          })}
          <p className="px-2.5 pt-2 pb-1 mt-1 border-t border-ink-100 text-sm text-ink-600">
            This is your own temporary account. Nobody else sees it, and it is deleted after 24 hours.
          </p>
        </div>
      )}
    </aside>
  );
}
