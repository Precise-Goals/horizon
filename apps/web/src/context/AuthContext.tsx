import React, { createContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { env } from '../env';
import { firebaseAuth } from '../lib/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';

export interface OperatorUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'Commander' | 'Operator';
}

export interface AuthContextType {
  user: OperatorUser | null;
  isLoading: boolean;
  errorMessage: string | null;
  login: (email: string, pass: string) => Promise<void>;
  register: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  /** Proof of sign-in for the Horizon server. */
  getToken: () => Promise<string | null>;
  clearError: () => void;
}

export const AuthContext = createContext<AuthContextType | null>(null);

const STORAGE_KEY_USER = 'horizon_auth_user';
const STORAGE_KEY_TOKEN = 'horizon_operator_token';

const getToken = async (): Promise<string | null> =>
  env.VITE_OFFLINE_SIGN_IN ? sessionStorage.getItem(STORAGE_KEY_TOKEN) : ((await firebaseAuth.currentUser?.getIdToken()) ?? null);

const toOperator = (fb: FirebaseUser): OperatorUser => ({
  uid: fb.uid,
  email: fb.email ?? '',
  displayName: fb.displayName || fb.email?.split('@')[0] || 'Operator',
  role: 'Commander',
});

const readSavedUser = (): OperatorUser | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_USER);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUserState] = useState<OperatorUser | null>(readSavedUser);
  const [isLoading, setIsLoading] = useState(!user);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const setUser = useCallback((next: OperatorUser | null) => {
    setUserState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem('horizon_bridgekey_wallet'); // left over from the wallet version
    } catch {
      // private browsing: the session still works, it is just not remembered
    }
  }, []);

  useEffect(() => {
    if (env.VITE_OFFLINE_SIGN_IN) {
      if (!sessionStorage.getItem(STORAGE_KEY_TOKEN)) setUser(null);
      setIsLoading(false);
      return;
    }
    return onAuthStateChanged(
        firebaseAuth,
        (fbUser) => {
          setUser(fbUser ? toOperator(fbUser) : null);
          setIsLoading(false);
        },
        (error) => {
          setErrorMessage(error.message);
          setIsLoading(false);
        }
      );
  }, [setUser]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const signIn = async (run: () => Promise<{ user: FirebaseUser }>, fallback: string): Promise<void> => {
    setErrorMessage(null);
    try {
      setUser(toOperator((await run()).user));
    } catch (err) {
      const message = err instanceof Error && err.message ? err.message : fallback;
      setErrorMessage(message);
      throw new Error(message);
    }
  };

  const operatorLogin = async (name: string, password: string): Promise<void> => {
    setErrorMessage(null);
    const res = await fetch(`${env.VITE_API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, password }),
    }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data?.token) {
      const message = typeof data?.detail === 'string' ? data.detail : 'The Horizon server did not answer. Check that it is running.';
      setErrorMessage(message);
      throw new Error(message);
    }
    sessionStorage.setItem(STORAGE_KEY_TOKEN, data.token);
    setUser({ uid: `operator:${data.name}`, email: '', displayName: data.name, role: 'Operator' });
  };

  const login = (email: string, pass: string) =>
    env.VITE_OFFLINE_SIGN_IN ? operatorLogin(email, pass) : signIn(
      () => signInWithEmailAndPassword(firebaseAuth, email.trim(), pass),
      'Could not sign you in. Check your email and password.'
    );

  const register = (email: string, pass: string) =>
    signIn(
      () => createUserWithEmailAndPassword(firebaseAuth, email.trim(), pass),
      'Could not create the account. Try a longer password.'
    );

  const loginWithGoogle = () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    return signIn(() => signInWithPopup(firebaseAuth, provider), 'Google sign-in did not finish. Allow pop-ups and try again.');
  };

  const logout = async (): Promise<void> => {
    sessionStorage.removeItem(STORAGE_KEY_TOKEN);
    try {
      await firebaseSignOut(firebaseAuth);
    } catch (e) {
      console.warn('Sign out warning:', e);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoading, errorMessage, login, register, loginWithGoogle, logout, getToken, clearError }}
    >
      {children}
    </AuthContext.Provider>
  );
};
