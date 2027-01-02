import { useEffect, useState } from 'react';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useRoute, useNavigate, matchRoute } from '@/lib/router';
import { isDemoMode } from '@/lib/api';
import { GITHUB_URL, href } from '@/lib/links';
import { Logo } from '@/components/Logo';
import { TryDemoButton } from '@/components/TryDemoButton';

export function Header() {
  const { user, loading, signOut, hasRole, isDemo } = useAuth();
  const route = useRoute();
  const nav = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => setOpen(false), [route.path]);

  const onPoster = matchRoute('/', route.path) !== null && !scrolled && !open;
  const links = [
    { label: 'Flights', path: '/search' },
    { label: 'My Trips', path: '/bookings' },
    ...(hasRole('admin') || hasRole('flight_company') ? [{ label: 'Admin', path: '/admin' }] : []),
  ];
  const leave = () => { signOut(); nav('/'); };

  return (
    <header className={`fixed inset-x-0 top-[var(--demo-bar,0px)] z-50 text-ink-950 transition-colors duration-200 ${onPoster ? '' : 'bg-white border-b border-ink-200'}`}>
      <div className="page flex h-[68px] items-center gap-8">
        <a href={href('/')} aria-label="SkyHaven home" className="rounded"><Logo /></a>

        <nav aria-label="Main" className="hidden md:flex items-center gap-1">
          {links.map((link) => {
            const current = matchRoute(link.path, route.path) !== null;
            return (
              <a key={link.path} href={href(link.path)} aria-current={current ? 'page' : undefined}
                className={`rounded-lg px-3.5 py-2 font-semibold transition-colors ${current ? 'bg-lagoon-900 text-white' : 'hover:bg-ink-950/10'}`}>
                {link.label}
              </a>
            );
          })}
        </nav>

        <div className="ml-auto hidden md:flex items-center gap-2">
          {loading ? null : user ? (
            <>
              <span className="max-w-[200px] truncate px-2 text-[15px] text-ink-700">{isDemo ? 'Demo account' : user.email}</span>
              <button onClick={leave} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 font-semibold hover:bg-ink-950/10">
                <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
              </button>
            </>
          ) : (
            <>
              <a href={href('/signin')} className="rounded-lg px-3.5 py-2 font-semibold hover:bg-ink-950/10">Sign in</a>
              <TryDemoButton className="btn-dark" errorClassName="absolute right-4 top-full w-80 shadow-ticket sm:right-6" />
            </>
          )}
        </div>

        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'} className="ml-auto grid h-11 w-11 place-items-center rounded-lg md:hidden">
          {open ? <X /> : <Menu />}
        </button>
      </div>

      {open && (
        <nav aria-label="Main" className="page border-t border-ink-100 pb-5 pt-2 md:hidden">
          {links.map((link) => <a key={link.path} href={href(link.path)} className="block border-b border-ink-100 py-3.5 font-display text-2xl font-semibold">{link.label}</a>)}
          <div className="mt-4 grid gap-2">
            {user ? (
              <button onClick={leave} className="btn-outline"><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</button>
            ) : (
              <>
                <TryDemoButton className="btn-dark" />
                <a href={href('/signin')} className="btn-outline">Sign in</a>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  const link = 'text-lagoon-100 hover:text-white hover:underline underline-offset-4';
  return (
    <footer className="bg-lagoon-900 text-white">
      <div className="page flex flex-wrap items-start justify-between gap-x-16 gap-y-8 py-12">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-3 text-base text-lagoon-100">A demo airline. No real flights are sold and no real money is used.</p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-14 gap-y-3 text-base">
          <a className={link} href={href('/search')}>Search flights</a>
          <a className={link} href={GITHUB_URL} target="_blank" rel="noreferrer">Source code</a>
          <a className={link} href={href('/bookings')}>My trips</a>
          <a className={link} href={`${GITHUB_URL}#how-it-works`} target="_blank" rel="noreferrer">How it works</a>
          {isDemoMode() && <a className={link} href={href('/settings')}>Settings</a>}
        </nav>
      </div>
    </footer>
  );
}
