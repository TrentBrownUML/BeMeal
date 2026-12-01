import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  confirmSignUp as confirmSignUpRequest,
  getFreshIdToken,
  restoreSession,
  signIn as signInRequest,
  signOut as signOutRequest,
  signUp as signUpRequest,
  type SessionUser,
} from '../../lib/auth';
import { isConfigured } from '../../lib/env';

type Status = 'loading' | 'signed_out' | 'signed_in';

interface AuthContextValue {
  status: Status;
  user: SessionUser | null;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  confirmSignUp: (email: string, code: string) => Promise<void>;
  signOut: () => void;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>(isConfigured ? 'loading' : 'signed_out');
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let cancelled = false;
    void restoreSession().then((session) => {
      if (cancelled) return;
      setUser(session);
      setStatus(session ? 'signed_in' : 'signed_out');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await signInRequest(email, password);
    setUser(session);
    setStatus('signed_in');
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    return signUpRequest(email, password);
  }, []);

  const confirmSignUp = useCallback(async (email: string, code: string) => {
    await confirmSignUpRequest(email, code);
  }, []);

  const signOut = useCallback(() => {
    signOutRequest();
    queryClient.clear();
    setUser(null);
    setStatus('signed_out');
  }, [queryClient]);

  const getIdToken = useCallback(async () => {
    const token = await getFreshIdToken();
    if (!token) setStatus('signed_out');
    return token;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      configured: isConfigured,
      signIn,
      signUp,
      confirmSignUp,
      signOut,
      getIdToken,
    }),
    [status, user, signIn, signUp, confirmSignUp, signOut, getIdToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
