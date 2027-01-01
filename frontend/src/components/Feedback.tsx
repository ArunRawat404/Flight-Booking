import type { ReactNode } from 'react';
import { AlertCircle, X } from 'lucide-react';

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-base text-danger-700 animate-fade-down">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="flex-1">{message}</p>
      {onDismiss && <button onClick={onDismiss} aria-label="Close" className="grid h-7 w-7 place-items-center rounded hover:bg-danger-100"><X className="h-4 w-4" /></button>}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  /** When it is all there is on the page, so its title is the heading of the page. */
  isPage?: boolean;
}

export function EmptyState({ title, description, action, isPage = false }: EmptyStateProps) {
  const Title = isPage ? 'h1' : 'h2';
  return (
    <div className="grid justify-items-center px-4 py-14 text-center">
      {/* an empty luggage belt */}
      <svg viewBox="0 0 240 110" className="w-56" aria-hidden="true">
        <path d="M10 62C10 50 20 44 32 44H208C220 44 230 50 230 62V78C230 84 226 88 220 88H20C14 88 10 84 10 78Z" fill="#0b4f4d" />
        <path d="M22 52H218C222 52 224 56 222 59L218 66H22L18 59C16 56 18 52 22 52Z" fill="#2e9690" />
        <path d="M58 52L50 66M94 52L88 66M130 52H128V66M164 52L170 66M200 52L208 66" stroke="#0b4f4d" strokeWidth="3" />
        <path d="M34 88V102M206 88V102" stroke="#082f2f" strokeWidth="8" strokeLinecap="round" />
        <path d="M0 106H240" stroke="#cbdbd8" strokeWidth="3" />
      </svg>
      <Title className="mt-6 text-3xl font-bold leading-tight">{title}</Title>
      {description && <p className="mt-1.5 max-w-[44ch] text-ink-600">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
