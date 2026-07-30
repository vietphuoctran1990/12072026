import { createContext, useContext, useState, type ReactNode } from 'react';
import type { User, LoginResponse } from '@restaurant/shared';
import { api, setSession, clearSession, getStoredUser, getToken } from './api';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser<User>());
  const [token, setToken] = useState<string | null>(() => getToken());

  async function login(username: string, password: string) {
    const res = await api<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    setSession(res.token, res.user);
    setUser(res.user);
    setToken(res.token);
  }

  function logout() {
    clearSession();
    setUser(null);
    setToken(null);
  }

  return <AuthContext.Provider value={{ user, token, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong AuthProvider');
  return ctx;
}
