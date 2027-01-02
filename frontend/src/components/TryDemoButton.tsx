import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useNavigate } from '@/lib/router';

interface TryDemoButtonProps {
  /** Where to go after the demo starts. */
  next?: string;
  label?: string;
  className?: string;
  /** Where the error goes, when there is no place for it below the button. */
  errorClassName?: string;
}

export function TryDemoButton({ next = '/search', label = 'Try the demo', className = 'btn-primary', errorClassName = '' }: TryDemoButtonProps) {
  const { startDemo } = useAuth();
  const nav = useNavigate();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setError('');
    setStarting(true);
    const res = await startDemo();
    setStarting(false);
    if (res.success) nav(next);
    else setError(res.error ?? 'Could not start the demo');
  };

  return (
    <>
      <button type="button" onClick={start} disabled={starting} className={className}>
        {starting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
        {starting ? 'Preparing your demo…' : label}
      </button>
      {error && <p role="alert" className={`mt-3 max-w-[40ch] rounded-lg border border-danger-200 bg-white px-3.5 py-2.5 text-base text-danger-700 ${errorClassName}`}>{error}</p>}
    </>
  );
}
