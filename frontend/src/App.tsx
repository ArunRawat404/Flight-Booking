import { AuthProvider, useAuth } from '@/lib/auth';
import { useRoute, useNavigate, matchRoute, signInPath } from '@/lib/router';
import { Header, Footer } from '@/components/Shell';
import { DemoBanner } from '@/components/DemoBanner';
import { DemoGuide } from '@/components/DemoGuide';
import { ServerNotice } from '@/components/ServerNotice';
import { EmptyState } from '@/components/Feedback';
import { href } from '@/lib/links';
import { HomePage } from '@/pages/HomePage';
import { SearchPage } from '@/pages/SearchPage';
import { FlightDetailPage } from '@/pages/FlightDetailPage';
import { BookingPage } from '@/pages/BookingPage';
import { BookingsPage } from '@/pages/BookingsPage';
import { AuthPage } from '@/pages/AuthPage';
import { Suspense, lazy, useEffect, useRef, type ReactNode } from 'react';

// few visitors open these, so do not make everyone download them
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const TITLES: [string, string][] = [
  ['/search', 'Search flights'], ['/flights/:id', 'Flight'], ['/booking/:id', 'Booking'], ['/bookings', 'My trips'],
  ['/admin', 'Admin'], ['/signin', 'Sign in'], ['/signup', 'Create an account'], ['/settings', 'Settings'],
];

/** Sets the title and moves the focus to the new page, so a screen reader notices that it changed. */
function usePageChange(path: string) {
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const title = TITLES.find(([pattern]) => matchRoute(pattern, path))?.[1];
    document.title = title ? `${title} | SkyHaven` : 'SkyHaven | Flight booking';
    if (!first.current) {
      main.current?.focus({ preventScroll: true });
      // a new page starts at the top, but another date in the search keeps its place
      window.scrollTo({ top: 0 });
    }
    first.current = false;
  }, [path]);
  return main;
}

function Router() {
  const route = useRoute();
  const { user, loading, isDemo } = useAuth();

  const path = route.path;
  const main = usePageChange(path);

  if (matchRoute('/signin', path)) {
    return (
      <>
        <DemoBanner />
        <AuthPage mode="signin" />
      </>
    );
  }
  if (matchRoute('/signup', path)) {
    return (
      <>
        <DemoBanner />
        <AuthPage mode="signup" />
      </>
    );
  }

  let page: ReactNode;

  if (matchRoute('/', path)) {
    page = <HomePage />;
  } else if (matchRoute('/search', path)) {
    page = <SearchPage />;
  } else if (matchRoute('/flights/:id', path)) {
    page = <FlightDetailPage />;
  } else if (matchRoute('/booking/:id', path)) {
    page = <BookingPage />;
  } else if (matchRoute('/bookings', path)) {
    page = <RequireAuth user={user} loading={loading}><BookingsPage /></RequireAuth>;
  } else if (matchRoute('/admin', path) || matchRoute('/admin/*', path)) {
    page = <RequireAdmin><AdminPage /></RequireAdmin>;
  } else if (matchRoute('/settings', path)) {
    page = <SettingsPage />;
  } else {
    page = <NotFound />;
  }

  return (
    <div className={`min-h-screen flex flex-col ${isDemo ? 'has-demo-guide' : ''}`}>
      <a href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <DemoBanner />
      <DemoGuide />
      <Header />
      <main id="main" ref={main} tabIndex={-1} className="flex-1 focus:outline-none"><Suspense fallback={<SessionLoading />}>{page}</Suspense></main>
      <Footer />
    </div>
  );
}

function SessionLoading() {
  return <div className="page min-h-screen pt-[108px]" aria-busy="true"><div className="skeleton h-64" /></div>;
}

function RequireAuth({ user, loading, children }: { user: ReturnType<typeof useAuth>['user']; loading: boolean; children: ReactNode }) {
  const nav = useNavigate();
  useEffect(() => {
    if (!loading && !user) nav(signInPath());
  }, [user, loading, nav]);

  if (loading) return <SessionLoading />;
  if (!user) return null;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading, hasRole } = useAuth();
  const nav = useNavigate();
  const isAdmin = hasRole('admin') || hasRole('flight_company');

  useEffect(() => {
    if (loading) return;
    if (!user) nav(signInPath());
    else if (!isAdmin) nav('/');
  }, [user, loading, isAdmin, nav]);

  if (loading) return <SessionLoading />;
  if (!user || !isAdmin) return null;
  return <>{children}</>;
}

function NotFound() {
  return (
    <div className="page min-h-screen pt-[108px]">
      <EmptyState isPage title="This page took off without us" description="The address is wrong, or the page is gone." action={<a href={href('/')} className="btn-dark">Back to home</a>} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router />
      <ServerNotice />
    </AuthProvider>
  );
}
