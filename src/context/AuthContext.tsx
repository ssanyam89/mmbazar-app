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
import { GoogleAccount, signInWithGoogle, signOutGoogle } from '../services/googleAuth';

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

/** Result of "Continue with Google". */
export type GoogleLoginResult =
  | { status: 'signed_in' }
  | { status: 'cancelled' }
  /** New customer: ask for the mobile number, then call completeGoogleSignup */
  | { status: 'needs_phone'; account: GoogleAccount };

export interface AuthResult {
  needsVerification?: boolean;
  /** Email the verification OTP should be sent to */
  email?: string;
  message?: string;
}

interface AuthContextValue {
  token: string | null;
  user: CustomerProfile | null;
  loading: boolean;
  isLoggedIn: boolean;
  login: (emailOrPhone: string, password: string) => Promise<AuthResult>;
  register: (payload: {
    f_name: string;
    l_name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<AuthResult>;
  /** Sends a 6-digit OTP to the email. Returns false if email verification is off on the server. */
  sendEmailOtp: (email: string) => Promise<boolean>;
  /** Verifies the OTP and signs the customer in. */
  verifyEmailOtp: (email: string, otp: string) => Promise<void>;
  /** Google account picker, then signs in (or tells the screen a new customer needs a phone number). */
  loginWithGoogle: () => Promise<GoogleLoginResult>;
  /** Creates the account for a new Google customer with their mobile number. */
  completeGoogleSignup: (account: GoogleAccount, name: string, phone: string) => Promise<void>;
  /** Emails a password reset link. */
  forgotPassword: (email: string) => Promise<string>;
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
      const identity = emailOrPhone.trim();
      const res = await apiRequest<{
        token?: string;
        temporary_token?: string;
        message?: string;
        email?: string;
      }>(ENDPOINTS.AUTH_LOGIN, {
        method: 'POST',
        body: JSON.stringify({
          email_or_phone: identity,
          password,
          // Backend requires the identity type
          type: identity.includes('@') ? 'email' : 'phone',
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
          email: res.email || (identity.includes('@') ? identity : undefined),
          message: res.message || 'Please verify your email to complete sign in.',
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
          email: payload.email,
          message: res.message || 'Account created! Please verify your email.',
        };
      }

      throw new Error(res.message || 'Registration failed');
    },
    [refreshUser]
  );

  const sendEmailOtp = useCallback(async (email: string) => {
    const res = await apiRequest<{ token?: string; message?: string }>(
      ENDPOINTS.AUTH_CHECK_EMAIL,
      {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      }
    );
    return res.token === 'active';
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, otp: string) => {
      const res = await apiRequest<{ token?: string; message?: string }>(
        ENDPOINTS.AUTH_VERIFY_EMAIL,
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), token: otp.trim() }),
        }
      );
      if (!res.token) {
        throw new Error(res.message || 'OTP verification failed');
      }
      await setAuthToken(res.token);
      setTokenState(res.token);
      await refreshUser();
    },
    [refreshUser]
  );

  const saveToken = useCallback(
    async (newToken: string) => {
      await setAuthToken(newToken);
      setTokenState(newToken);
      await refreshUser();
    },
    [refreshUser]
  );

  const loginWithGoogle = useCallback(async (): Promise<GoogleLoginResult> => {
    const account = await signInWithGoogle();
    if (!account) return { status: 'cancelled' };
    const guestId = await getOrCreateGuestId();
    const res = await apiRequest<{
      token?: string;
      status?: boolean;
      temp_token?: string;
      user?: { is_active?: number | boolean };
      error?: string;
    }>(ENDPOINTS.AUTH_SOCIAL_LOGIN, {
      method: 'POST',
      body: JSON.stringify({
        token: account.accessToken,
        unique_id: account.id,
        email: account.email,
        medium: 'google',
        guest_id: guestId,
      }),
    });
    if (res.token) {
      await saveToken(res.token);
      return { status: 'signed_in' };
    }
    if (res.temp_token) {
      return { status: 'needs_phone', account };
    }
    if (res.user) {
      throw new Error(
        res.user.is_active === 0 || res.user.is_active === false
          ? 'This account is blocked. Please contact support.'
          : 'Please verify your mobile number by signing in with your password.'
      );
    }
    throw new Error(res.error || 'Google sign-in failed. Please try again.');
  }, [saveToken]);

  const completeGoogleSignup = useCallback(
    async (account: GoogleAccount, name: string, phone: string) => {
      const res = await apiRequest<{ token?: string; temp_token?: string; message?: string }>(
        ENDPOINTS.AUTH_SOCIAL_REGISTER,
        {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            email: account.email,
            phone,
            // lets the server check that this Gmail really belongs to the customer
            token: account.accessToken,
            medium: 'google',
          }),
        }
      );
      if (res.token) {
        await saveToken(res.token);
        return;
      }
      throw new Error(res.message || 'Account created. Please sign in to continue.');
    },
    [saveToken]
  );

  const forgotPassword = useCallback(async (email: string) => {
    const res = await apiRequest<{ message?: string }>(
      ENDPOINTS.AUTH_FORGOT_PASSWORD,
      {
        method: 'POST',
        body: JSON.stringify({ email_or_phone: email.trim(), type: 'email' }),
      }
    );
    return res.message || 'Password reset link sent to your email.';
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest(ENDPOINTS.AUTH_LOGOUT);
    } catch {
      // Clear local session even if server token already expired
    }
    await setAuthToken(null);
    setTokenState(null);
    setUser(null);
    signOutGoogle();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      user,
      loading,
      isLoggedIn: Boolean(token),
      login,
      register,
      sendEmailOtp,
      verifyEmailOtp,
      loginWithGoogle,
      completeGoogleSignup,
      forgotPassword,
      logout,
      refreshUser,
    }),
    [
      token,
      user,
      loading,
      login,
      register,
      sendEmailOtp,
      verifyEmailOtp,
      loginWithGoogle,
      completeGoogleSignup,
      forgotPassword,
      logout,
      refreshUser,
    ]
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
