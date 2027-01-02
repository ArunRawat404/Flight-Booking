import { useState, type FormEvent } from 'react';
import { useAuth } from '@/lib/auth';
import { useNavigate, useRoute } from '@/lib/router';
import { isDemoMode } from '@/lib/api';
import { href } from '@/lib/links';
import { HeroScene } from '@/components/art/HeroScene';
import { ErrorBanner } from '@/components/Feedback';
import { Logo } from '@/components/Logo';
import { TryDemoButton } from '@/components/TryDemoButton';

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

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await (isSignIn ? signIn : signUp)(email, password);
    setLoading(false);
    if (res.success) nav(next);
    else setError(res.error ?? 'Something went wrong');
  };

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <HeroScene keep="right" plane="right-[4%] top-[32%] w-[78%]" />
        <p className="absolute left-10 top-28 max-w-[8ch] font-display text-[88px] font-bold leading-[.9] text-lagoon-900">{isSignIn ? 'Good to see you' : 'Come along'}</p>
      </div>

      <div className="grid content-center justify-items-center px-5 py-10">
        <div className="w-full max-w-[420px]">
          <a href={href('/')} aria-label="SkyHaven home" className="mb-10 inline-block rounded"><Logo /></a>

          <div className="rounded-xl bg-marigold-100 p-5">
            <h2 className="text-3xl font-bold leading-none">Just looking around?</h2>
            <p className="mb-4 mt-1.5 text-base text-ink-800">Get a ready account in one click. No email needed, and every feature is open.</p>
            <TryDemoButton next={next} className="btn-dark w-full" />
          </div>

          <h1 className="mt-10 text-4xl font-bold leading-none">{isSignIn ? 'Sign in' : 'Create an account'}</h1>
          {isDemoMode() && isSignIn && <p className="mt-2 text-base text-ink-600">Sample account: traveler@skyhaven.com with password</p>}
          {error && <div className="mt-5"><ErrorBanner message={error} onDismiss={() => setError('')} /></div>}

          <form onSubmit={submit} className="mt-5 grid gap-4">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input id="password" type="password" required minLength={isSignIn ? 1 : 8} maxLength={40} autoComplete={isSignIn ? 'current-password' : 'new-password'}
                aria-describedby={isSignIn ? undefined : 'password-hint'} value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
              {!isSignIn && <p id="password-hint" className="mt-1.5 text-sm text-ink-600">8 to 40 characters</p>}
            </div>
            <button type="submit" disabled={loading} className="btn-primary mt-1 min-h-[52px] text-lg">{loading ? 'One moment' : isSignIn ? 'Sign in' : 'Create account'}</button>
          </form>

          <p className="mt-6 text-base text-ink-700">
            {isSignIn ? 'New here? ' : 'Have an account? '}
            <a className="link" href={href(`${isSignIn ? '/signup' : '/signin'}?next=${encodeURIComponent(next)}`)}>{isSignIn ? 'Create an account' : 'Sign in'}</a>
          </p>
        </div>
      </div>
    </main>
  );
}
