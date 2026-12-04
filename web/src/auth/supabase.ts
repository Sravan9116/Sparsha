import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createClient,
  type Session,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseUrl = rawSupabaseUrl?.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

const REMEMBER_MODE_KEY = 'sparsha_auth_remember';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref')
);

function getRememberPreference(): boolean {
  if (typeof window === 'undefined') return true;
  return window.localStorage.getItem(REMEMBER_MODE_KEY) !== 'session';
}

export function setRememberPreference(remember: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(REMEMBER_MODE_KEY, remember ? 'local' : 'session');
}

// Routes Supabase Auth session tokens to localStorage (persistent) or sessionStorage (tab-only).
// Passwords and chat messages are NEVER stored here.
const adaptiveAuthStorage = {
  getItem: (key: string): string | null => {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
  },
  setItem: (key: string, value: string): void => {
    if (typeof window === 'undefined') return;
    if (getRememberPreference()) {
      window.localStorage.setItem(key, value);
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
      window.localStorage.removeItem(key);
    }
  },
  removeItem: (key: string): void => {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
  },
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: adaptiveAuthStorage,
      },
    })
  : null;

export interface SignUpOutcome {
  requiresEmailVerification: boolean;
  email: string;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  accessToken: string | null;
  userId: string | null;
  loading: boolean;
  isPasswordRecovery: boolean;
  urlAuthError: string | null;
  clearUrlAuthError: () => void;
  clearPasswordRecovery: () => void;
  signIn: (email: string, password: string, rememberSession: boolean) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<SignUpOutcome>;
  resendVerificationEmail: (email: string) => Promise<void>;
  sendPasswordResetEmail: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function parseUrlAuthParams(): { errorMsg: string | null; isRecoveryHint: boolean; code: string | null } {
  if (typeof window === 'undefined') {
    return { errorMsg: null, isRecoveryHint: false, code: null };
  }
  const search = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hash = new URLSearchParams(hashRaw);

  const errCode = search.get('error_code') || hash.get('error_code');
  const errDesc = search.get('error_description') || hash.get('error_description');
  const err = search.get('error') || hash.get('error');
  const typeParam = search.get('type') || hash.get('type');
  const code = search.get('code');

  let errorMsg: string | null = null;
  if (errCode === 'otp_expired') {
    errorMsg = 'This verification or password reset link has expired. Please request a new one.';
  } else if (errDesc) {
    errorMsg = errDesc.replace(/\+/g, ' ');
  } else if (err) {
    errorMsg = 'This authentication link is invalid or expired. Please request a fresh link.';
  }

  return {
    errorMsg,
    isRecoveryHint: typeParam === 'recovery',
    code,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [urlAuthError, setUrlAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const urlInfo = parseUrlAuthParams();
    if (urlInfo.errorMsg) {
      setUrlAuthError(urlInfo.errorMsg);
    }
    if (urlInfo.isRecoveryHint) {
      setIsPasswordRecovery(true);
    }

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (nextSession?.user?.is_anonymous) {
        // Explicitly reject any leftover anonymous session
        void supabase.auth.signOut();
        setSession(null);
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setSession(nextSession);
    });

    const restoreSession = async () => {
      try {
        if (urlInfo.code) {
          const { error: exchErr } = await supabase.auth.exchangeCodeForSession(urlInfo.code);
          if (exchErr && mounted) {
            setUrlAuthError(
              'This link has expired or was already used. Please request a new link.'
            );
          }
          // Clean PKCE code from URL bar after handling
          if (typeof window !== 'undefined') {
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }

        const { data } = await supabase.auth.getSession();
        if (!mounted) return;

        if (data.session?.user?.is_anonymous) {
          await supabase.auth.signOut();
          setSession(null);
        } else {
          setSession(data.session ?? null);
        }
      } catch {
        if (mounted) setSession(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void restoreSession();

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (
    email: string,
    password: string,
    rememberSession: boolean
  ): Promise<void> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    setRememberPreference(rememberSession);

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw error;
    }
    if (data.user?.is_anonymous) {
      await supabase.auth.signOut();
      throw new Error('Anonymous sign-in is disabled. Please use a registered account.');
    }
    setIsPasswordRecovery(false);
    setSession(data.session);
  };

  const signUp = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<SignUpOutcome> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const trimmedEmail = email.trim();
    const redirectUrl = `${window.location.origin}/signin?verified=1`;

    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
        emailRedirectTo: redirectUrl,
      },
    });

    if (error) {
      throw error;
    }

    // Supabase returns empty identities array when email already exists and confirmation is ON
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(
        'An account with this email already exists. Please sign in or reset your password.'
      );
    }

    const requiresVerification = !data.session;
    if (data.session) {
      setSession(data.session);
    }

    return {
      requiresEmailVerification: requiresVerification,
      email: trimmedEmail,
    };
  };

  const resendVerificationEmail = async (email: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/signin?verified=1`,
      },
    });
    if (error) throw error;
  };

  const sendPasswordResetEmail = async (email: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase client is not configured.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setIsPasswordRecovery(false);
    // Sign out cleanly so user explicitly logs in with their new password
    await supabase.auth.signOut();
    setSession(null);
  };

  const signOut = async (): Promise<void> => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setIsPasswordRecovery(false);
    setSession(null);
  };

  return React.createElement(
    AuthContext.Provider,
    {
      value: {
        session,
        user: session?.user ?? null,
        accessToken: session?.access_token ?? null,
        userId: session?.user?.id ?? null,
        loading,
        isPasswordRecovery,
        urlAuthError,
        clearUrlAuthError: () => setUrlAuthError(null),
        clearPasswordRecovery: () => setIsPasswordRecovery(false),
        signIn,
        signUp,
        resendVerificationEmail,
        sendPasswordResetEmail,
        updatePassword,
        signOut,
      },
    },
    children
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
