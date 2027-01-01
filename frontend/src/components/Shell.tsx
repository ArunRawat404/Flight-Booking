import { useEffect, useState } from 'react';
import { Plane, Menu, X, LogOut, Ticket, Settings, ChevronDown } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useRoute, useNavigate, matchRoute } from '@/lib/router';
import { isDemoMode } from '@/lib/api';
import { TryDemoButton } from '@/components/TryDemoButton';

const GITHUB_URL = 'https://github.com/ArunRawat404/Flight-Booking';

export function Header() {
  const { user, signOut, hasRole, isDemo } = useAuth();
  const route = useRoute();
  const nav = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const onHome = matchRoute('/', route.path) !== null;
  const transparent = onHome && !scrolled;

  const linkClass = (active: boolean) =>
    `text-sm font-medium transition-colors ${transparent ? 'text-white/80 hover:text-white' : 'text-ink-600 hover:text-sky-600'} ${active ? (transparent ? 'text-white' : 'text-sky-600') : ''}`;

  const links: { label: string; path: string; match: string }[] = [
    { label: 'Flights', path: '/search', match: '/search' },
    { label: 'My Trips', path: '/bookings', match: '/bookings' },
  ];
  const canManage = hasRole('admin') || hasRole('flight_company');
  if (canManage) {
    links.push({ label: 'Admin', path: '/admin', match: '/admin' });
  }

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        transparent ? 'bg-transparent' : 'bg-white/90 backdrop-blur-md border-b border-ink-100 shadow-sm'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <button onClick={() => nav('/')} className="flex items-center gap-2 group">
            <div className={`relative grid place-items-center w-9 h-9 rounded-xl ${transparent ? 'bg-white/15' : 'bg-sky-600'} transition-transform group-hover:scale-105`}>
              <Plane className={`w-5 h-5 ${transparent ? 'text-white' : 'text-white'} -rotate-45`} />
            </div>
            <span className={`font-display font-bold text-lg ${transparent ? 'text-white' : 'text-ink-900'}`}>
              Sky<span className="text-sky-500">Haven</span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7">
            {links.map((l) => (
              <button key={l.path} onClick={() => nav(l.path)} className={linkClass(matchRoute(l.match, route.path) !== null)}>
                {l.label}
              </button>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {isDemoMode() && (
              <span className="badge bg-gold-100 text-gold-700" title={`Demo mode — backend not connected. Add your API Gateway URL in Settings.`}>
                <span className="w-1.5 h-1.5 rounded-full bg-gold-500 animate-pulse-soft" /> Demo
              </span>
            )}
            {!user ? (
              <>
                <button onClick={() => nav('/signin')} className={linkClass(false)}>Sign In</button>
                <button onClick={() => nav('/signup')} className={linkClass(false)}>Sign Up</button>
                <TryDemoButton className="btn-primary text-sm" />
              </>
            ) : (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className={`flex items-center gap-2 rounded-xl pl-2 pr-3 py-1.5 transition ${transparent ? 'hover:bg-white/10' : 'hover:bg-sky-50'}`}
                >
                  <div className="grid place-items-center w-8 h-8 rounded-full bg-sky-600 text-white text-sm font-semibold">
                    {user.email[0]?.toUpperCase()}
                  </div>
                  <ChevronDown className={`w-4 h-4 ${transparent ? 'text-white/70' : 'text-ink-400'} transition ${menuOpen ? 'rotate-180' : ''}`} />
                </button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 card p-1.5 z-50 animate-scale-in origin-top-right">
                      <div className="px-3 py-2 border-b border-ink-100 mb-1">
                        <p className="text-xs text-ink-400">Signed in as</p>
                        <p className="text-sm font-medium text-ink-800 truncate">{isDemo ? 'Demo account' : user.email}</p>
                      </div>
                      <MenuItem icon={<Ticket className="w-4 h-4" />} label="My Trips" onClick={() => { setMenuOpen(false); nav('/bookings'); }} />
                      {canManage && <MenuItem icon={<Settings className="w-4 h-4" />} label="Admin Console" onClick={() => { setMenuOpen(false); nav('/admin'); }} />}
                      <div className="h-px bg-ink-100 my-1" />
                      <MenuItem icon={<LogOut className="w-4 h-4" />} label="Sign Out" onClick={() => { setMenuOpen(false); signOut(); nav('/'); }} danger />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <button className="md:hidden" onClick={() => setMobileOpen((o) => !o)}>
            {mobileOpen ? <X className={`w-6 h-6 ${transparent ? 'text-white' : 'text-ink-800'}`} /> : <Menu className={`w-6 h-6 ${transparent ? 'text-white' : 'text-ink-800'}`} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-ink-100 px-4 py-4 space-y-1 animate-fade-down">
          {links.map((l) => (
            <button key={l.path} onClick={() => { setMobileOpen(false); nav(l.path); }} className="block w-full text-left px-3 py-2.5 rounded-lg text-ink-700 hover:bg-sky-50 font-medium">
              {l.label}
            </button>
          ))}
          <div className="h-px bg-ink-100 my-2" />
          {!user ? (
            <>
            <div className="flex gap-2 px-3">
              <button onClick={() => { setMobileOpen(false); nav('/signin'); }} className="btn-outline flex-1 text-sm">Sign In</button>
              <button onClick={() => { setMobileOpen(false); nav('/signup'); }} className="btn-outline flex-1 text-sm">Sign Up</button>
            </div>
            <div className="px-3 pt-2"><TryDemoButton className="btn-primary w-full text-sm" /></div>
            </>
          ) : (
            <>
              <div className="px-3 py-2 text-sm text-ink-500">{isDemo ? 'Demo account' : user.email}</div>
              <button onClick={() => { setMobileOpen(false); signOut(); nav('/'); }} className="block w-full text-left px-3 py-2.5 rounded-lg text-danger-600 hover:bg-danger-50 font-medium">
                Sign Out
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${danger ? 'text-danger-600 hover:bg-danger-50' : 'text-ink-700 hover:bg-sky-50'}`}
    >
      {icon}
      {label}
    </button>
  );
}

export function Footer() {
  const nav = useNavigate();
  return (
    <footer className="bg-ink-950 text-ink-200 mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2 mb-3">
              <div className="grid place-items-center w-9 h-9 rounded-xl bg-sky-600">
                <Plane className="w-5 h-5 text-white -rotate-45" />
              </div>
              <span className="font-display font-bold text-lg text-white">SkyHaven</span>
            </div>
            <p className="text-sm text-ink-300 leading-relaxed">Your gateway to the skies. Search, book, and fly with confidence.</p>
          </div>
          <FooterCol title="Explore" links={[{ label: 'Search Flights', onClick: () => nav('/search') }, { label: 'My Trips', onClick: () => nav('/bookings') }]} />
          <FooterCol title="Project" links={[
            { label: 'Source code', onClick: () => window.open(GITHUB_URL, '_blank', 'noopener') },
            { label: 'How it works', onClick: () => window.open(`${GITHUB_URL}#how-it-works`, '_blank', 'noopener') },
            ...(isDemoMode() ? [{ label: 'Settings', onClick: () => nav('/settings') }] : []),
          ]} />
        </div>
        <div className="mt-10 pt-6 border-t border-ink-800 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className="text-xs text-ink-400">© {new Date().getFullYear()} SkyHaven. Built for the Flight Booking microservice backend.</p>
          {isDemoMode() && <p className="text-xs text-gold-400">Demo mode active — connect your backend in Settings</p>}
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: { label: string; onClick: () => void }[] }) {
  return (
    <div>
      <h4 className="text-white font-semibold text-sm mb-3">{title}</h4>
      <ul className="space-y-2">
        {links.map((l) => (
          <li key={l.label}>
            <button onClick={l.onClick} className="text-sm text-ink-300 hover:text-white transition">{l.label}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
