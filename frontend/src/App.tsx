import { AuthProvider, useAuth } from '@/lib/auth';
import { useRoute, useNavigate, matchRoute, signInPath } from '@/lib/router';
import { Header, Footer } from '@/components/Shell';
import { DemoBanner } from '@/components/DemoBanner';
import { DemoGuide } from '@/components/DemoGuide';
import { HomePage } from '@/pages/HomePage';
import { SearchPage } from '@/pages/SearchPage';
import { FlightDetailPage } from '@/pages/FlightDetailPage';
import { BookingPage } from '@/pages/BookingPage';
import { BookingsPage } from '@/pages/BookingsPage';
import { AuthPage } from '@/pages/AuthPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { AdminPage } from '@/pages/AdminPage';
import { useEffect, type ReactNode } from 'react';

function Router() {
  const route = useRoute();
  const { user, loading } = useAuth();
  const nav = useNavigate();

  const path = route.path;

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
    page = <NotFound onHome={() => nav('/')} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <DemoBanner />
      <Header />
      <main className="flex-1">{page}</main>
      <Footer />
      <DemoGuide />
    </div>
  );
}

function SessionLoading() {
  return (
    <div className="min-h-screen grid place-items-center bg-sky-50">
      <div className="animate-pulse text-ink-400 text-sm">Loading…</div>
    </div>
  );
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

function NotFound({ onHome }: { onHome: () => void }) {
  return (
    <div className="min-h-screen grid place-items-center bg-sky-50 pt-20">
      <div className="text-center px-4">
        <p className="font-display font-bold text-6xl text-sky-600">404</p>
        <h1 className="font-display font-semibold text-xl text-ink-800 mt-3">Page not found</h1>
        <p className="text-sm text-ink-500 mt-2">The page you're looking for doesn't exist.</p>
        <button onClick={onHome} className="btn-primary mt-6">Back to home</button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router />
    </AuthProvider>
  );
}
