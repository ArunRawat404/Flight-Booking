import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Airport } from '@/types';

interface AirportPickerProps {
  label: string;
  value: string;
  airports: Airport[];
  /** The airport picked on the other side, flying there from itself makes no sense. */
  exclude?: string;
  onChange: (code: string) => void;
}

const cityOf = (airport?: Airport) => airport?.city?.name ?? airport?.name ?? '';

/** Type a city, airport or code and pick from the list. Works with the arrow keys too. */
export function AirportPicker({ label, value, airports, exclude, onChange }: AirportPickerProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const selected = airports.find((a) => a.code === value);
  const open = query !== null;

  const options = useMemo(() => {
    const words = (query ?? '').trim().toLowerCase();
    return airports.filter((a) => a.code !== exclude && `${a.code} ${a.name} ${cityOf(a)}`.toLowerCase().includes(words));
  }, [airports, exclude, query]);

  const show = () => { setQuery(''); setActive(0); };
  const pick = (airport?: Airport) => {
    if (airport) onChange(airport.code);
    setQuery(null);
    input.current?.blur();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return show();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + options.length) % Math.max(options.length, 1));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      pick(options[active]);
    } else if (e.key === 'Escape') {
      setQuery(null);
    }
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="block text-sm font-semibold text-ink-600">{label}</label>
      <div className="flex items-baseline gap-2.5">
        <span className="shrink-0 font-display text-[40px] font-bold leading-none text-ink-950" aria-hidden="true">{value}</span>
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && options[active] ? `${id}-${options[active].code}` : undefined}
          autoComplete="off"
          spellCheck={false}
          value={query ?? (cityOf(selected) || value)}
          placeholder="City or code"
          onFocus={show}
          onBlur={() => setQuery(null)}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          className="w-full cursor-pointer bg-transparent py-2 text-lg font-medium text-ink-800 placeholder:text-ink-400 focus:outline-none"
        />
      </div>
      <div className={`h-0.5 rounded ${open ? 'bg-lagoon-500' : 'bg-ink-200'}`} />

      {open && (
        <ul id={`${id}-list`} role="listbox" aria-label={label} className="absolute left-0 top-full z-50 mt-2 max-h-80 w-[min(340px,calc(100vw-3.5rem))] overflow-auto rounded-xl border border-ink-200 bg-white p-1.5 shadow-ticket animate-scale-in">
          {options.length === 0 && <li className="px-3 py-3 text-base text-ink-600">No airport found</li>}
          {options.map((airport, i) => (
            <li
              key={airport.code}
              id={`${id}-${airport.code}`}
              role="option"
              aria-selected={airport.code === value}
              // before blur, otherwise the list closes and the click is lost
              onPointerDown={(e) => { e.preventDefault(); pick(airport); }}
              onPointerMove={() => setActive(i)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 ${i === active ? 'bg-lagoon-50' : ''}`}
            >
              <span className="w-12 font-display text-2xl font-bold leading-none text-lagoon-700">{airport.code}</span>
              <span>
                <span className="block font-semibold leading-tight">{cityOf(airport)}</span>
                <span className="block text-sm leading-tight text-ink-600">{airport.name}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
