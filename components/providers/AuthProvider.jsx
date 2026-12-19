'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  getFirebaseClientAuth,
  isFirebaseClientConfigured,
  setRuntimeFirebaseConfig,
  signOutFirebase,
  subscribeFirebaseAuth,
} from '@/lib/firebase/client.mjs';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [system, setSystem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [firebaseReady, setFirebaseReady] = useState(() =>
    isFirebaseClientConfigured()
  );

  const getAuthHeaders = useCallback(async () => {
    const headers = {};
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } else if (isFirebaseClientConfigured()) {
      const auth = getFirebaseClientAuth();
      if (auth?.currentUser) {
        const token = await auth.currentUser.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }
    }
    return headers;
  }, [firebaseUser]);

  const apiFetch = useCallback(
    async (url, options = {}) => {
      const authHeaders = await getAuthHeaders();
      const headers = {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...authHeaders,
        ...(options.headers || {}),
      };
      const res = await fetch(url, {
        ...options,
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = new Error(data.error || `Request failed (${res.status})`);
        error.status = res.status;
        error.code = data.code;
        error.details = data.details;
        throw error;
      }
      return data;
    },
    [getAuthHeaders]
  );

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    try {
      const sysRes = await fetch('/api/system/status');
      const sysData = await sysRes.json().catch(() => null);
      if (sysData?.firebaseClientConfig) {
        setRuntimeFirebaseConfig(sysData.firebaseClientConfig);
        setFirebaseReady(true);
      }
      setSystem(sysData);

      const meData = await apiFetch('/api/auth/me');
      setUser(meData.user);
      if (meData.system) setSystem(meData.system);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    if (firebaseReady || isFirebaseClientConfigured()) {
      const unsub = subscribeFirebaseAuth((fbUser) => {
        setFirebaseUser(fbUser);
        if (fbUser) {
          // Ensure any prior demo session cookie is cleared once a real Firebase user signs in
          fetch('/api/auth/demo', { method: 'DELETE' }).catch(() => {});
        }
      });
      return () => unsub();
    }
    return undefined;
  }, [firebaseReady]);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth, firebaseUser]);

  const signInDemo = useCallback(
    async (userId = undefined) => {
      // Never mix an active Firebase session with a passwordless demo session
      await signOutFirebase().catch(() => {});
      setFirebaseUser(null);

      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userId ? { userId } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Demo sign-in could not be started.');
      }
      await refreshAuth();
      return data;
    },
    [refreshAuth]
  );

  const signOut = useCallback(async () => {
    await fetch('/api/auth/demo', { method: 'DELETE' }).catch(() => {});
    await signOutFirebase().catch(() => {});
    setUser(null);
    setFirebaseUser(null);
  }, []);

  const isDemoSession = Boolean(user?.isDemo || user?.authProvider === 'demo');

  return (
    <AuthContext.Provider
      value={{
        user,
        system,
        loading,
        isDemoSession,
        apiFetch,
        getAuthHeaders,
        refreshAuth,
        signInDemo,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
