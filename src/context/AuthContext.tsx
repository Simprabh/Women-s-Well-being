import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigMessage,
} from '../lib/supabaseClient';
import type { ProfileUpdateInput, UserProfile } from '../types/safestride';

interface AuthActionResult {
  ok: boolean;
  message: string;
  requiresEmailConfirmation?: boolean;
  unconfirmedEmail?: boolean;
}

export interface AuthContextValue {
  isConfigured: boolean;
  configMessage: string | null;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  authLoading: boolean;
  profileLoading: boolean;
  profileError: string | null;
  sessionExpiredMessage: string | null;
  passwordRecoveryMode: boolean;
  clearSessionExpiredMessage: () => void;
  clearPasswordRecoveryMode: () => void;
  signUpWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<AuthActionResult>;
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>;
  resendConfirmationEmail: (email: string) => Promise<AuthActionResult>;
  requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  completePasswordReset: (newPassword: string) => Promise<AuthActionResult>;
  refreshProfile: () => Promise<void>;
  updateProfile: (
    input: ProfileUpdateInput
  ) => Promise<{ ok: boolean; message: string; profile?: UserProfile }>;
  handleSessionExpired: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

const NEUTRAL_SIGNUP_CONFIRMATION_MESSAGE =
  'If this email address is eligible for registration, a confirmation email has been sent. Please verify your email address before signing in.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(null);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(false);

  const wasAuthenticatedRef = useRef<boolean>(false);
  const manualSignOutRef = useRef<boolean>(false);
  const profileSyncInFlightRef = useRef<string | null>(null);

  const ensureProfileForSession = useCallback(
    async (activeSession: Session, fallbackFullName?: string): Promise<UserProfile | null> => {
      const userId = activeSession.user.id;
      if (profileSyncInFlightRef.current === userId) {
        return null;
      }

      profileSyncInFlightRef.current = userId;
      setProfileLoading(true);
      setProfileError(null);

      try {
        const response = await fetch('/api/profile/ensure', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeSession.access_token}`,
          },
          body: JSON.stringify(
            fallbackFullName ? { full_name: fallbackFullName } : {}
          ),
        });

        if (response.status === 401) {
          setProfile(null);
          setSession(null);
          setUser(null);
          setSessionExpiredMessage('Your session has expired. Please sign in again.');
          if (supabase) {
            await supabase.auth.signOut({ scope: 'local' });
          }
          return null;
        }

        const payload = (await response.json().catch(() => null)) as
          | { profile?: UserProfile; error?: string }
          | null;

        if (!response.ok || !payload?.profile) {
          setProfileError(
            payload?.error || 'Unable to load your profile from the database.'
          );
          return null;
        }

        setProfile(payload.profile);
        return payload.profile;
      } catch {
        setProfileError('Network error while loading your profile.');
        return null;
      } finally {
        setProfileLoading(false);
        profileSyncInFlightRef.current = null;
      }
    },
    []
  );

  useEffect(() => {
    const client = supabase;
    if (!client || !isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;

    const initializeSession = async () => {
      try {
        const { data, error } = await client.auth.getSession();
        if (!mounted) return;

        if (error) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setAuthLoading(false);
          return;
        }

        const initialSession = data.session ?? null;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession) {
          wasAuthenticatedRef.current = true;
          await ensureProfileForSession(initialSession);
        }
      } finally {
        if (mounted) {
          setAuthLoading(false);
        }
      }
    };

    void initializeSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }

      if (nextSession) {
        wasAuthenticatedRef.current = true;
        manualSignOutRef.current = false;
        setSessionExpiredMessage(null);

        if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
          void ensureProfileForSession(nextSession);
        } else if (event === 'TOKEN_REFRESHED') {
          setProfile((current) => {
            if (!current || current.id !== nextSession.user.id) {
              void ensureProfileForSession(nextSession);
            }
            return current;
          });
        }
      } else {
        setProfile(null);
        setProfileError(null);
        setPasswordRecoveryMode(false);

        if (
          event === 'SIGNED_OUT' &&
          wasAuthenticatedRef.current &&
          !manualSignOutRef.current
        ) {
          setSessionExpiredMessage('Your session has expired. Please sign in again.');
        }

        wasAuthenticatedRef.current = false;
        manualSignOutRef.current = false;
      }

      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [ensureProfileForSession]);

  const signUpWithEmail = useCallback(
    async (
      fullName: string,
      email: string,
      password: string
    ): Promise<AuthActionResult> => {
      if (!supabase || !isSupabaseConfigured) {
        return {
          ok: false,
          message:
            supabaseConfigMessage ||
            'Supabase authentication is not configured yet.',
        };
      }

      const trimmedName = fullName.trim().replace(/\s+/g, ' ');
      const trimmedEmail = email.trim().toLowerCase();

      try {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: { full_name: trimmedName },
            emailRedirectTo: window.location.origin,
          },
        });

        if (error) {
          const msg = error.message.toLowerCase();
          // Prevent account enumeration on duplicate registrations
          if (
            msg.includes('already registered') ||
            msg.includes('already exists') ||
            (error as { code?: string }).code === 'user_already_exists'
          ) {
            return {
              ok: true,
              requiresEmailConfirmation: true,
              message: NEUTRAL_SIGNUP_CONFIRMATION_MESSAGE,
            };
          }

          if (msg.includes('rate limit') || error.status === 429) {
            return {
              ok: false,
              message:
                'Too many registration requests were made. Please wait a few minutes and try again.',
            };
          }

          return {
            ok: false,
            message:
              'Unable to complete registration. Please check your details and try again.',
          };
        }

        // Supabase returns empty identities when email already exists and confirmation is enabled
        if (
          data.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          return {
            ok: true,
            requiresEmailConfirmation: true,
            message: NEUTRAL_SIGNUP_CONFIRMATION_MESSAGE,
          };
        }

        if (data.session) {
          wasAuthenticatedRef.current = true;
          await ensureProfileForSession(data.session, trimmedName);
          return {
            ok: true,
            requiresEmailConfirmation: false,
            message: 'Account created and authenticated successfully.',
          };
        }

        return {
          ok: true,
          requiresEmailConfirmation: true,
          message: NEUTRAL_SIGNUP_CONFIRMATION_MESSAGE,
        };
      } catch {
        return {
          ok: false,
          message: 'A network error occurred while creating your account.',
        };
      }
    },
    [ensureProfileForSession]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase || !isSupabaseConfigured) {
        return {
          ok: false,
          message:
            supabaseConfigMessage ||
            'Supabase authentication is not configured yet.',
        };
      }

      const trimmedEmail = email.trim().toLowerCase();

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          const msg = error.message.toLowerCase();
          const code = (error as { code?: string }).code;

          if (msg.includes('email not confirmed') || code === 'email_not_confirmed') {
            return {
              ok: false,
              unconfirmedEmail: true,
              message:
                'Please confirm your email address before signing in. Check your inbox for the verification link or request a new confirmation email below.',
            };
          }

          if (msg.includes('rate limit') || error.status === 429) {
            return {
              ok: false,
              message: 'Too many sign-in attempts. Please wait a moment and try again.',
            };
          }

          return {
            ok: false,
            message: 'Invalid email address or password.',
          };
        }

        if (!data.session) {
          return {
            ok: false,
            message: 'Unable to establish an authenticated session. Please try again.',
          };
        }

        wasAuthenticatedRef.current = true;
        setSessionExpiredMessage(null);
        setSession(data.session);
        setUser(data.session.user);
        await ensureProfileForSession(data.session);

        return {
          ok: true,
          message: 'Signed in successfully.',
        };
      } catch {
        return {
          ok: false,
          message: 'A network error occurred while signing in.',
        };
      }
    },
    [ensureProfileForSession]
  );

  const resendConfirmationEmail = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      if (!supabase || !isSupabaseConfigured) {
        return {
          ok: false,
          message: 'Supabase authentication is not configured yet.',
        };
      }

      try {
        const { error } = await supabase.auth.resend({
          type: 'signup',
          email: email.trim().toLowerCase(),
          options: {
            emailRedirectTo: window.location.origin,
          },
        });

        if (error && error.status === 429) {
          return {
            ok: false,
            message: 'Please wait briefly before requesting another confirmation email.',
          };
        }

        return {
          ok: true,
          message:
            'If an unconfirmed account exists for this email, a new confirmation link has been sent.',
        };
      } catch {
        return {
          ok: false,
          message: 'Unable to resend confirmation email right now.',
        };
      }
    },
    []
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      if (!supabase || !isSupabaseConfigured) {
        return {
          ok: false,
          message: 'Supabase authentication is not configured yet.',
        };
      }

      try {
        const { error } = await supabase.auth.resetPasswordForEmail(
          email.trim().toLowerCase(),
          {
            redirectTo: window.location.origin,
          }
        );

        if (error && error.status === 429) {
          return {
            ok: false,
            message: 'Too many reset requests. Please wait a moment and try again.',
          };
        }

        return {
          ok: true,
          message:
            'If an account exists for this email address, a password reset link has been sent.',
        };
      } catch {
        return {
          ok: false,
          message: 'Unable to process password reset right now.',
        };
      }
    },
    []
  );

  const completePasswordReset = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      if (!supabase || !isSupabaseConfigured) {
        return {
          ok: false,
          message: 'Supabase authentication is not configured yet.',
        };
      }

      try {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          return {
            ok: false,
            message: 'Unable to update password. Please request a fresh reset link.',
          };
        }
        setPasswordRecoveryMode(false);
        return {
          ok: true,
          message: 'Password updated successfully.',
        };
      } catch {
        return {
          ok: false,
          message: 'A network error occurred while updating your password.',
        };
      }
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    setProfileLoading(true);
    setProfileError(null);
    try {
      const response = await fetch('/api/profile', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (response.status === 401) {
        setSession(null);
        setUser(null);
        setProfile(null);
        setSessionExpiredMessage('Your session has expired. Please sign in again.');
        if (supabase) {
          await supabase.auth.signOut({ scope: 'local' });
        }
        return;
      }

      if (response.status === 404) {
        await ensureProfileForSession(session);
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | { profile?: UserProfile; error?: string }
        | null;

      if (!response.ok || !payload?.profile) {
        setProfileError(payload?.error || 'Unable to load your profile.');
        return;
      }

      setProfile(payload.profile);
    } catch {
      setProfileError('Network error while refreshing your profile.');
    } finally {
      setProfileLoading(false);
    }
  }, [ensureProfileForSession, session]);

  const updateProfile = useCallback(
    async (
      input: ProfileUpdateInput
    ): Promise<{ ok: boolean; message: string; profile?: UserProfile }> => {
      if (!session) {
        return {
          ok: false,
          message: 'You must be signed in to update your profile.',
        };
      }

      try {
        const response = await fetch('/api/profile', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            full_name: input.full_name,
            preferred_language: input.preferred_language,
            discreet_mode_enabled: input.discreet_mode_enabled,
          }),
        });

        if (response.status === 401) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setSessionExpiredMessage('Your session has expired. Please sign in again.');
          if (supabase) {
            await supabase.auth.signOut({ scope: 'local' });
          }
          return {
            ok: false,
            message: 'Your session has expired. Please sign in again.',
          };
        }

        const payload = (await response.json().catch(() => null)) as
          | { profile?: UserProfile; error?: string }
          | null;

        if (!response.ok || !payload?.profile) {
          return {
            ok: false,
            message: payload?.error || 'Unable to save profile changes.',
          };
        }

        setProfile(payload.profile);
        return {
          ok: true,
          message: 'Profile preferences saved to PostgreSQL.',
          profile: payload.profile,
        };
      } catch {
        return {
          ok: false,
          message: 'Network error while saving your profile.',
        };
      }
    },
    [session]
  );

  const signOut = useCallback(async () => {
    manualSignOutRef.current = true;
    wasAuthenticatedRef.current = false;
    setPasswordRecoveryMode(false);
    setSessionExpiredMessage(null);
    setProfile(null);
    setProfileError(null);
    setSession(null);
    setUser(null);

    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Local state is already cleared even if network revoke fails
      }
    }
  }, []);

  const handleSessionExpired = useCallback(async () => {
    setSession(null);
    setUser(null);
    setProfile(null);
    setSessionExpiredMessage('Your session has expired. Please sign in again.');
    if (supabase) {
      try {
        await supabase.auth.signOut({ scope: 'local' });
      } catch {
        // Ignore local revoke errors
      }
    }
  }, []);

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const clearPasswordRecoveryMode = useCallback(() => {
    setPasswordRecoveryMode(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        configMessage: supabaseConfigMessage,
        session,
        user,
        profile,
        authLoading,
        profileLoading,
        profileError,
        sessionExpiredMessage,
        passwordRecoveryMode,
        clearSessionExpiredMessage,
        clearPasswordRecoveryMode,
        signUpWithEmail,
        signInWithEmail,
        resendConfirmationEmail,
        requestPasswordReset,
        completePasswordReset,
        refreshProfile,
        updateProfile,
        handleSessionExpired,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
