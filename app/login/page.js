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
    <div className="min-h-screen bg-gradient-to-b from-[#070b14] via-[#09101d] to-[#070b14] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-emerald-600 text-white shadow-lg ring-1 ring-emerald-400/30">
            <Lock className="h-6 w-6 text-emerald-100" />
          </div>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-100">
          Context Fabric
        </h1>
        <p className="mt-1 text-[11px] font-mono uppercase tracking-widest text-emerald-300">
          Intelligence Needs Context · Your Context. Your Control.
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Portable human-owned context infrastructure with server-enforced Context Lock.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-[#0d1424] border border-slate-800 rounded-xl shadow-2xl p-6 sm:p-8 space-y-6">
          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {firebaseEnabled ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-emerald-400" />
                  Firebase Owner Authentication
                </h2>
                <span className="text-[10px] font-mono rounded bg-emerald-950/70 border border-emerald-500/30 px-2 py-0.5 text-emerald-300">
                  PRODUCTION AUTH
                </span>
              </div>

              <form onSubmit={handleFirebaseSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@company.com"
                    className="w-full rounded-md border border-slate-700 bg-[#080d18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-slate-700 bg-[#080d18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-md bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-sm font-medium text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50 transition-all"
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
                className="w-full rounded-md border border-slate-700 bg-[#090e1a] px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Continue with Google
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setIsRegister((v) => !v)}
                  className="text-xs font-medium text-emerald-300 hover:text-emerald-200"
                >
                  {isRegister
                    ? 'Already have an owner account? Sign in'
                    : 'Need a new owner account? Register'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#090e1a] p-3.5 text-xs text-slate-400 space-y-1">
              <div className="font-semibold text-slate-200">
                Firebase Web Auth Not Configured
              </div>
              <p>
                Set <code className="font-mono text-emerald-300">NEXT_PUBLIC_FIREBASE_*</code> variables to
                enable Firebase Authentication.
              </p>
            </div>
          )}

          {demoAllowed && (
            <div className="pt-4 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-amber-400" />
                  Explicit Local Demo Mode
                </h2>
                <span className="text-[10px] font-mono rounded border border-amber-500/30 bg-amber-950/60 px-2 py-0.5 text-amber-300">
                  DEMO MODE
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Starts a passwordless local demo session with pre-seeded Core, Personal, Trivora,
                Client A, Client B, RAIMO, FreeTools, and Research contexts while enforcing full
                server-side Context Lock authorization.
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoSignIn('owner-demo-1')}
                className="w-full flex items-center justify-center gap-2 rounded-md bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-white disabled:opacity-50 transition-colors"
              >
                Enter Demo Workspace (Jaibhagwan Jindal)
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoSignIn('owner-demo-2')}
                className="w-full rounded-md border border-slate-700 bg-[#090e1a] px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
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
