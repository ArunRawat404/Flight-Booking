import { Minus, Plus } from 'lucide-react';

export const MAX_SEATS = 9;

interface StepperProps {
  value: number;
  max?: number;
  /** What is counted, for screen readers: "traveller" or "seat". */
  unit: string;
  onChange: (value: number) => void;
}

export function Stepper({ value, max = MAX_SEATS, unit, onChange }: StepperProps) {
  const button = 'grid h-10 w-10 place-items-center rounded-full border border-ink-300 text-ink-900 transition-colors hover:border-ink-900 disabled:opacity-35 disabled:hover:border-ink-300';
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={button} disabled={value <= 1} aria-label={`One ${unit} less`} onClick={() => onChange(value - 1)}><Minus className="h-4 w-4" /></button>
      <span className="w-7 text-center font-display text-[32px] font-bold leading-none tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={button} disabled={value >= max} aria-label={`One ${unit} more`} onClick={() => onChange(value + 1)}><Plus className="h-4 w-4" /></button>
    </div>
  );
}
