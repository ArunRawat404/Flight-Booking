/** Remembers what a demo visitor already tried, for the checklist in DemoGuide. */
export type DemoStep = 'book' | 'cancel' | 'admin';

const KEY = 'skyhaven_demo_steps';
export const DEMO_STEP_DONE = 'skyhaven-demo-step';

export function getDoneSteps(): DemoStep[] {
  try {
    const steps = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(steps) ? steps : [];
  } catch {
    return [];
  }
}

export function markStepDone(step: DemoStep) {
  const steps = new Set(getDoneSteps()).add(step);
  localStorage.setItem(KEY, JSON.stringify([...steps]));
  window.dispatchEvent(new Event(DEMO_STEP_DONE));
}

export function resetDemoSteps() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(DEMO_STEP_DONE));
}
