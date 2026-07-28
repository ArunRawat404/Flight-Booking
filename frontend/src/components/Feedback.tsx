import { AlertCircle, X } from 'lucide-react';
import { useEffect } from 'react';

export function ErrorBanner({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  useEffect(() => {}, []);
  return (
    <div className="flex items-start gap-3 rounded-xl bg-danger-50 border border-danger-100 px-4 py-3 text-sm text-danger-700 animate-fade-down">
      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
      <p className="flex-1">{message}</p>
      {onDismiss && <button onClick={onDismiss} className="shrink-0 hover:text-danger-800"><X className="w-4 h-4" /></button>}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon?: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-4 animate-fade-in">
      {icon && <div className="grid place-items-center w-16 h-16 rounded-2xl bg-sky-50 text-sky-400 mb-4">{icon}</div>}
      <h3 className="font-display font-semibold text-lg text-ink-800">{title}</h3>
      {description && <p className="text-sm text-ink-400 mt-1.5 max-w-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
