import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ENDPOINTS } from '../config/env';
import {
  apiRequest,
  getAuthToken,
  getOrCreateGuestId,
  setAuthToken,
} from '../services/api';
import { ImagePath } from '../types/config';

export interface CustomerProfile {
  id: number;
  f_name: string;
  l_name: string;
  email: string;
  phone: string;
  image?: string;
  image_full_url?: ImagePath;
  wallet_balance?: number;
  loyalty_point?: number;
}

interface AuthContextValue {
  token: string | null;
  user: CustomerProfile | null;
  loading: boolean;
  isLoggedIn: boolean;
  login: (emailOrPhone: string, password: string) => Promise<{
    needsVerification?: boolean;
    message?: string;
  }>;
  register: (payload: {
    f_name: string;
    l_name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<{ needsVerification?: boolean; message?: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<CustomerProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await apiRequest<CustomerProfile>(
        ENDPOINTS.CUSTOMER_INFO
      );
      setUser(profile);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await getAuthToken();
        if (stored) {
          setTokenState(stored);
          await refreshUser();
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [refreshUser]);

  const login = useCallback(
    async (emailOrPhone: string, password: string) => {
      const guestId = await getOrCreateGuestId();
      const res = await apiRequest<{
        token?: string;
        temporary_token?: string;
        message?: string;
      }>(ENDPOINTS.AUTH_LOGIN, {
        method: 'POST',
        body: JSON.stringify({
          email_or_phone: emailOrPhone.trim(),
          password,
          guest_id: guestId,
        }),
      });

      if (res.token) {
        await setAuthToken(res.token);
        setTokenState(res.token);
        await refreshUser();
        return {};
      }

      if (res.temporary_token) {
        return {
          needsVerification: true,
          message:
            res.message ||
            'Please verify your email/phone to complete sign in.',
        };
      }

      throw new Error(res.message || 'Login failed');
    },
    [refreshUser]
  );

  const register = useCallback(
    async (payload: {
      f_name: string;
      l_name: string;
      email: string;
      phone: string;
      password: string;
    }) => {
      const guestId = await getOrCreateGuestId();
      const res = await apiRequest<{
        token?: string;
        temporary_token?: string;
        message?: string;
      }>(ENDPOINTS.AUTH_REGISTER, {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          guest_id: guestId,
        }),
      });

      if (res.token) {
        await setAuthToken(res.token);
        setTokenState(res.token);
        await refreshUser();
        return {};
      }

      if (res.temporary_token) {
        return {
          needsVerification: true,
          message:
            res.message || 'Account created! Please verify your email/phone.',
        };
      }

      throw new Error(res.message || 'Registration failed');
    },
    [refreshUser]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest(ENDPOINTS.AUTH_LOGOUT);
    } catch {
      // Clear local session even if server token already expired
    }
    await setAuthToken(null);
    setTokenState(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      loading,
      isLoggedIn: Boolean(token),
      login,
      register,
      logout,
      refreshUser,
    }),
    [token, user, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
