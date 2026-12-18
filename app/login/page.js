'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, ShieldCheck, KeyRound, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import {
  isFirebaseClientConfigured,
  registerWithFirebaseEmail,
  signInWithFirebaseEmail,
  signInWithFirebaseGoogle,
} from '@/lib/firebase/client.mjs';

export default function LoginPage() {
  const router = useRouter();
  const { user, system, loading, signInDemo, refreshAuth } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && user) {
      router.replace('/');
    }
  }, [loading, user, router]);

  const handleFirebaseSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isRegister) {
        await registerWithFirebaseEmail(email, password);
      } else {
        await signInWithFirebaseEmail(email, password);
      }
      await refreshAuth();
      router.replace('/');
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setSubmitting(true);
    try {
      await signInWithFirebaseGoogle();
      await refreshAuth();
      router.replace('/');
    } catch (err) {
      setError(err.message || 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoSignIn = async (demoUserId) => {
    setError('');
    setSubmitting(true);
    try {
      await signInDemo(demoUserId);
      router.replace('/');
    } catch (err) {
      setError(err.message || 'Demo sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const firebaseEnabled = Boolean(
    system?.firebaseClientConfigured || isFirebaseClientConfigured()
  );
  const demoAllowed = system?.storageMode === 'demo';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-white shadow-sm">
            <Lock className="h-6 w-6 text-teal-300" />
          </div>
        </div>
        <h1 className="mt-4 text-center text-2xl font-bold tracking-tight text-navy-900">
          Context Fabric
        </h1>
        <p className="mt-1.5 text-center text-sm text-slate-600">
          Human-owned hierarchical context infrastructure with server-enforced Context Lock
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {firebaseEnabled ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-navy-900 flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-indigo-600" />
                  Firebase Owner Authentication
                </h2>
                <span className="text-[11px] font-mono rounded bg-teal-50 border border-teal-200 px-2 py-0.5 text-teal-700">
                  PRODUCTION AUTH
                </span>
              </div>

              <form onSubmit={handleFirebaseSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@company.com"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting
                    ? 'Authenticating...'
                    : isRegister
                      ? 'Create Owner Account'
                      : 'Sign In with Email'}
                </button>
              </form>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting}
                className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Continue with Google
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setIsRegister((v) => !v)}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  {isRegister
                    ? 'Already have an owner account? Sign in'
                    : 'Need a new owner account? Register'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-navy-900">
                Firebase Web Auth Not Configured
              </div>
              <p>
                Set <code className="font-mono">NEXT_PUBLIC_FIREBASE_*</code> variables to
                enable Firebase Authentication.
              </p>
            </div>
          )}

          {demoAllowed && (
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-navy-900 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-amber-600" />
                  Explicit Local Demo Mode
                </h2>
                <span className="text-[11px] font-mono rounded bg-amber-100 px-2 py-0.5 text-amber-800">
                  DEMO MODE
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Starts an authenticated local demo session with pre-seeded Core, Trivora,
                Client A, Client B, RAIMO, FreeTools, and Research contexts while enforcing
                full server-side Context Lock authorization.
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoSignIn('owner-demo-1')}
                className="w-full flex items-center justify-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-navy-800 disabled:opacity-50"
              >
                Enter Demo Workspace (Jaibhagwan Jindal)
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoSignIn('owner-demo-2')}
                className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Sign In as Secondary Demo Owner (Isolation Test)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
