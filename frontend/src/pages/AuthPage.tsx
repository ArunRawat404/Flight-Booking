import { useState } from 'react';
import { Plane, Mail, Lock, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useNavigate, useRoute } from '@/lib/router';
import { TryDemoButton } from '@/components/TryDemoButton';
import { isDemoMode } from '@/lib/api';
import { ErrorBanner } from '@/components/Feedback';

export function AuthPage({ mode }: { mode: 'signin' | 'signup' }) {
  const { signIn, signUp } = useAuth();
  const nav = useNavigate();
  const route = useRoute();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isSignIn = mode === 'signin';
  // only pages of this site, never another address
  const requested = route.query.get('next') ?? '';
  const next = requested.startsWith('/') ? requested : '/search';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const fn = isSignIn ? signIn : signUp;
    const res = await fn(email, password);
    setLoading(false);
    if (res.success) {
      nav(next);
    } else {
      setError(res.error ?? 'Something went wrong');
    }
  };

  const fillDemo = () => {
    setEmail('traveler@skyhaven.com');
    setPassword('password');
  };

  return (
    <div className="min-h-screen flex">
      {/* Left visual panel */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-ink-950 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-ink-900 via-sky-900 to-ink-950" />
        <div className="absolute inset-0 bg-grid-sky [background-size:40px_40px] opacity-30" />
        <div className="absolute top-1/3 -left-20 w-72 h-72 bg-sky-500/20 rounded-full blur-3xl animate-pulse-soft" />
        <div className="absolute bottom-1/4 right-10 w-64 h-64 bg-gold-500/10 rounded-full blur-3xl" />
        <div className="absolute top-20 left-1/3 text-white/10 animate-plane-fly">
          <Plane className="w-16 h-16 -rotate-45" />
        </div>

        <div className="relative z-10 flex flex-col justify-between p-12 text-white">
          <button onClick={() => nav('/')} className="flex items-center gap-2 w-fit">
            <div className="grid place-items-center w-9 h-9 rounded-xl bg-white/15">
              <Plane className="w-5 h-5 -rotate-45" />
            </div>
            <span className="font-display font-bold text-lg">SkyHaven</span>
          </button>

          <div className="max-w-md">
            <h1 className="font-display font-bold text-4xl leading-tight">
              {isSignIn ? 'Welcome back to the skies.' : 'Your next journey starts here.'}
            </h1>
            <p className="mt-4 text-white/70 leading-relaxed">
              {isSignIn
                ? 'Sign in to manage your trips, check in, and pick up where you left off.'
                : 'Create an account to search flights, book seats, and manage your travel — all in one place.'}
            </p>
            <div className="mt-8 flex items-center gap-6">
              <Stat value="5 min" label="Seats held for you" />
              <Stat value="Free" label="Cancellation" />
              <Stat value="24/7" label="Booking" />
            </div>
          </div>

          <p className="text-xs text-white/40">Built with Node.js microservices, React, MySQL and RabbitMQ.</p>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center px-4 py-12 bg-sky-50">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <div className="grid place-items-center w-9 h-9 rounded-xl bg-sky-600">
              <Plane className="w-5 h-5 text-white -rotate-45" />
            </div>
            <span className="font-display font-bold text-lg text-ink-900">SkyHaven</span>
          </div>

          <div className="card p-8 animate-fade-up">
            <h2 className="font-display font-bold text-2xl text-ink-900">{isSignIn ? 'Sign in' : 'Create your account'}</h2>
            <p className="text-sm text-ink-500 mt-1.5">
              {isSignIn ? "Enter your details to access your account." : "Start booking flights in just a minute."}
            </p>

            <div className="mt-5 rounded-xl bg-sky-50 border border-sky-100 p-4">
              <p className="text-sm font-semibold text-ink-900">Just looking around?</p>
              <p className="text-xs text-ink-500 mt-0.5 mb-3">Get a ready account in one click, no email needed. You can try all features.</p>
              <TryDemoButton next={next} className="btn-primary w-full" />
            </div>
            <div className="mt-5 flex items-center gap-3 text-xs text-ink-400">
              <span className="h-px flex-1 bg-ink-100" />or {isSignIn ? 'sign in' : 'sign up'} with email<span className="h-px flex-1 bg-ink-100" />
            </div>

            {isDemoMode() && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-gold-50 border border-gold-100 px-4 py-3 text-sm text-gold-800">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                <p>Demo mode is active. Use <button onClick={fillDemo} className="font-semibold underline underline-offset-2">traveler@skyhaven.com / password</button> to explore, or connect your backend in Settings.</p>
              </div>
            )}

            {error && <div className="mt-5"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="email">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-300" />
                  <input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input pl-11"
                  />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="password">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-ink-300" />
                  <input
                    id="password"
                    type="password"
                    required
                    minLength={5}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input pl-11"
                  />
                </div>
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full">
                {loading ? 'Please wait…' : (<>{isSignIn ? 'Sign in' : 'Create account'} <ArrowRight className="w-4 h-4" /></>)}
              </button>
            </form>

            <p className="text-sm text-center text-ink-500 mt-6">
              {isSignIn ? "Don't have an account? " : 'Already have an account? '}
              <button onClick={() => nav(`${isSignIn ? '/signup' : '/signin'}?next=${encodeURIComponent(next)}`)} className="font-semibold text-sky-600 hover:text-sky-700">
                {isSignIn ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display font-bold text-2xl text-white">{value}</p>
      <p className="text-xs text-white/50">{label}</p>
    </div>
  );
}
