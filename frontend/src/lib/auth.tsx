import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser } from '@/types';
import { api, getToken, getStoredUser, isDemoMode } from '@/lib/api';
import { demoUser, demoToken } from '@/lib/demoData';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => void;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = getStoredUser();
    if (stored && getToken()) {
      setUser(stored);
    } else if (isDemoMode()) {
      setUser(null);
    }
    setLoading(false);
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

  const signOut = () => {
    api.signout();
    setUser(null);
  };

  const hasRole = (role: string) => {
    if (!user?.roles) return false;
    return user.roles.includes(role);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, hasRole }}>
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
  if (isDemoMode() && !getToken()) {
    localStorage.setItem('skyhaven_token', demoToken);
    localStorage.setItem('skyhaven_user', JSON.stringify(demoUser));
  }
}
