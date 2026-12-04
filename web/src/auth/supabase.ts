import React, { createContext, useContext, useEffect, useState } from 'react';
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseUrl = rawSupabaseUrl?.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-ref')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

interface AuthContextValue {
  session: Session | null;
  accessToken: string | null;
  userId: string | null;
  isAnonymous: boolean;
  loading: boolean;
  authError: string | null;
  ensureGuestSession: () => Promise<string | null>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  resetAnonymousSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setAuthError('Supabase environment variables are not configured in web/.env.');
      return;
    }

    let mounted = true;

    const initAuth = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          if (mounted) {
            setSession(data.session);
            setAuthError(null);
          }
          return;
        }
        const { data: anonData, error } = await supabase.auth.signInAnonymously();
        if (error) {
          if (mounted) setAuthError(error.message);
        } else if (mounted) {
          setSession(anonData.session);
          setAuthError(null);
        }
      } catch (err) {
        if (mounted) {
          setAuthError(err instanceof Error ? err.message : 'Auth initialization failed');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) setSession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const ensureGuestSession = async (): Promise<string | null> => {
    if (!supabase) return null;
    if (session?.access_token) return session.access_token;
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) {
      setAuthError(error.message);
      return null;
    }
    setSession(data.session);
    setAuthError(null);
    return data.session?.access_token ?? null;
  };

  const signInWithEmail = async (email: string, password: string): Promise<void> => {
    if (!supabase) throw new Error('Supabase not configured');
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Offer clean signup if user doesn't exist yet
      const { data: signUpData, error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
      });
      if (signUpErr) {
        setAuthError(signUpErr.message);
        throw signUpErr;
      }
      setSession(signUpData.session);
      return;
    }
    setSession(data.session);
  };

  const resetAnonymousSession = async (): Promise<void> => {
    if (!supabase) return;
    await supabase.auth.signOut();
    const { data, error } = await supabase.auth.signInAnonymously();
    if (!error) {
      setSession(data.session);
      setAuthError(null);
    }
  };

  return React.createElement(
    AuthContext.Provider,
    {
      value: {
        session,
        accessToken: session?.access_token ?? null,
        userId: session?.user?.id ?? null,
        isAnonymous: Boolean(session?.user?.is_anonymous ?? true),
        loading,
        authError,
        ensureGuestSession,
        signInWithEmail,
        resetAnonymousSession,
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
