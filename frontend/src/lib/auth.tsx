import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser } from '@/types';
import {
  api,
  getToken,
  getStoredUser,
  isDemoMode,
  setToken,
  setStoredUser,
  SESSION_ENDED,
} from '@/lib/api';
import { resetDemoSteps } from '@/lib/demoSteps';
import { demoUser, demoToken } from '@/lib/demoData';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  startDemo: () => Promise<{ success: boolean; error?: string }>;
  signOut: () => void;
  /** True for a visitor who uses a temporary account without sign up. */
  isDemo: boolean;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function isRestorableSession(user: unknown, token: unknown): boolean {
  if (typeof token !== 'string' || token === '') return false;
  if (typeof user !== 'object' || user === null || Array.isArray(user)) return false;

  const candidate = user as { id?: unknown; email?: unknown; roles?: unknown };
  if (typeof candidate.id !== 'number' || !Number.isInteger(candidate.id) || candidate.id <= 0) {
    return false;
  }
  if (typeof candidate.email !== 'string') return false;
  if (!Array.isArray(candidate.roles)) return false;
  return true;
}

export function clearSession() {
  try {
    setToken(null);
    setStoredUser(null);
  } catch {
    // localStorage can throw in restricted contexts; the in-memory state is
    // still reset by the caller, so there is nothing useful to do here.
  }
}

export function restoreSession(): AuthUser | null {
  let stored: AuthUser | null = null;
  let token: string | null = null;
  try {
    stored = getStoredUser();
    token = getToken();
  } catch {
    clearSession();
    return null;
  }

  if (!isRestorableSession(stored, token)) {
    clearSession();
    return null;
  }
  return stored;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUser(restoreSession());
    setLoading(false);

    const onSessionEnded = () => setUser(null);
    window.addEventListener(SESSION_ENDED, onSessionEnded);
    return () => window.removeEventListener(SESSION_ENDED, onSessionEnded);
  }, []);

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    const res = await api.signin(email, password);
    if (res.success) {
      setUser(res.data);
      return { success: true };
    }
    return { success: false, error: res.message };
  };

  const signUp: AuthContextValue['signUp'] = async (email, password) => {
    const res = await api.signup(email, password);
    if (res.success) {
      setUser(res.data);
      return { success: true };
    }
    return { success: false, error: res.message };
  };

  const startDemo: AuthContextValue['startDemo'] = async () => {
    const res = await api.startDemo();
    if (res.success) {
      resetDemoSteps();
      setUser(res.data);
      return { success: true };
    }
    return { success: false, error: res.message };
  };

  const signOut = () => {
    api.signout();
    setUser(null);
  };

  const hasRole = (role: string) => {
    if (!user || !Array.isArray(user.roles)) return false;
    return user.roles.includes(role);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, startDemo, signOut, hasRole, isDemo: hasRole('demo') }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function ensureDemoUser() {
  if (!isDemoMode() || getToken()) return;
  if (!isRestorableSession(demoUser, demoToken)) return;
  setToken(demoToken);
  setStoredUser(demoUser);
}
