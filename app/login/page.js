'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Lock,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import {
  formatFirebaseAuthError,
  isFirebaseClientConfigured,
  registerWithFirebaseEmail,
  sendFirebasePasswordReset,
  signInWithFirebaseEmail,
  signInWithFirebaseGoogle,
} from '@/lib/firebase/client.mjs';

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.21 7.21 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { user, system, loading, signInDemo, refreshAuth } = useAuth();
  const [mode, setMode] = useState('signin'); // 'signin' | 'register' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busyAction, setBusyAction] = useState(''); // '' | 'google' | 'email' | 'demo' | 'reset'
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!loading && user) {
      router.replace('/');
    }
  }, [loading, user, router]);

  const handleFirebaseSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusyAction(mode === 'reset' ? 'reset' : 'email');
    try {
      if (mode === 'reset') {
        await sendFirebasePasswordReset(email);
        setNotice(
          'If an account exists for that email address, a password reset link has been sent.'
        );
        return;
      }

      if (mode === 'register') {
        await registerWithFirebaseEmail(email, password);
      } else {
        await signInWithFirebaseEmail(email, password);
      }
      await fetch('/api/auth/demo', { method: 'DELETE' }).catch(() => {});
      await refreshAuth();
      router.replace('/');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setBusyAction('google');
    try {
      await signInWithFirebaseGoogle();
      await fetch('/api/auth/demo', { method: 'DELETE' }).catch(() => {});
      await refreshAuth();
      router.replace('/');
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusyAction('');
    }
  };

  const handleDemoSignIn = async (localUserId = undefined) => {
    setError('');
    setNotice('');
    setBusyAction('demo');
    try {
      await signInDemo(localUserId);
      router.replace('/');
    } catch (err) {
      setError(err?.message || 'Unable to start the demo workspace right now. Please try again.');
    } finally {
      setBusyAction('');
    }
  };

  const firebaseEnabled = Boolean(
    system?.firebaseClientConfigured || isFirebaseClientConfigured()
  );
  const demoAvailable = system?.demoEnabled !== false;
  const isLocalDemoStorage = system?.storageMode === 'demo';
  const isBusy = Boolean(busyAction);

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#070b14] via-[#09101d] to-[#070b14] flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-teal-700 to-emerald-600 text-white shadow-lg ring-1 ring-emerald-400/30">
            <Lock className="h-6 w-6 text-emerald-100" />
          </div>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-100">
          Context Fabric
        </h1>
        <p className="mt-1 text-[11px] font-mono uppercase tracking-[0.18em] text-emerald-300">
          Intelligence Needs Context.
        </p>
        <p className="mt-1.5 text-xs text-slate-400">
          Your context. Your control.
        </p>
      </div>

      <div className="mt-7 sm:mx-auto sm:w-full sm:max-w-md space-y-4">
        <div className="bg-[#0d1424] border border-slate-800 rounded-xl shadow-2xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-100">
              {mode === 'register'
                ? 'Create your account'
                : mode === 'reset'
                  ? 'Reset your password'
                  : 'Welcome back'}
            </h2>
            {firebaseEnabled && (
              <span className="text-[10px] font-mono rounded bg-emerald-950/70 border border-emerald-500/30 px-2 py-0.5 text-emerald-300">
                SECURE AUTH
              </span>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-3 text-xs text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {firebaseEnabled ? (
            <div className="space-y-4">
              {mode !== 'reset' && (
                <>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isBusy}
                    className="w-full flex items-center justify-center gap-2.5 rounded-lg border border-slate-700 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-white disabled:opacity-50 transition-colors shadow-sm"
                  >
                    {busyAction === 'google' ? (
                      <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
                    ) : (
                      <GoogleLogo />
                    )}
                    <span>
                      {busyAction === 'google'
                        ? 'Connecting to Google...'
                        : 'Continue with Google'}
                    </span>
                  </button>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-800" />
                    <span className="mx-3 shrink-0 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                      Or continue with email
                    </span>
                    <div className="flex-grow border-t border-slate-800" />
                  </div>
                </>
              )}

              <form onSubmit={handleFirebaseSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Email address
                  </label>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-medium text-slate-300">
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setError('');
                            setNotice('');
                          }}
                          className="text-[11px] font-medium text-emerald-300 hover:text-emerald-200"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-teal-500 hover:to-emerald-500 disabled:opacity-50 transition-all shadow-sm"
                >
                  {(busyAction === 'email' || busyAction === 'reset') && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {mode === 'reset' ? (
                    <>
                      <Mail className="h-4 w-4" />
                      <span>
                        {busyAction === 'reset'
                          ? 'Sending reset link...'
                          : 'Send password reset email'}
                      </span>
                    </>
                  ) : mode === 'register' ? (
                    <span>
                      {busyAction === 'email' ? 'Creating account...' : 'Create account'}
                    </span>
                  ) : (
                    <span>{busyAction === 'email' ? 'Signing in...' : 'Sign in'}</span>
                  )}
                </button>
              </form>

              <div className="pt-1 text-center text-xs text-slate-400">
                {mode === 'signin' && (
                  <>
                    New to Context Fabric?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError('');
                        setNotice('');
                      }}
                      className="font-medium text-emerald-300 hover:text-emerald-200"
                    >
                      Create account
                    </button>
                  </>
                )}
                {mode === 'register' && (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin');
                        setError('');
                        setNotice('');
                      }}
                      className="font-medium text-emerald-300 hover:text-emerald-200"
                    >
                      Sign in
                    </button>
                  </>
                )}
                {mode === 'reset' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setError('');
                      setNotice('');
                    }}
                    className="font-medium text-emerald-300 hover:text-emerald-200"
                  >
                    Back to sign in
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-800 bg-[#090e1a] p-3.5 text-xs text-slate-400 space-y-1">
              <div className="font-semibold text-slate-200">
                Account Sign-In Unavailable
              </div>
              <p>
                Configure Firebase Web credentials to enable Google and Email/Password sign-in,
                or explore the isolated demo workspace below.
              </p>
            </div>
          )}
        </div>

        {demoAvailable && (
          <div className="bg-[#0d1424]/90 border border-amber-500/25 rounded-xl shadow-xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                Explore the Demo
              </h2>
              <span className="text-[10px] font-mono rounded border border-amber-500/30 bg-amber-950/60 px-2 py-0.5 text-amber-300">
                No password
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Explore a preconfigured Context Fabric workspace without creating an account.
              Demo data is isolated from real users and enforces full server-side Context Lock.
            </p>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => handleDemoSignIn()}
              className="w-full flex items-center justify-center gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 transition-colors"
            >
              {busyAction === 'demo' ? (
                <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
              ) : null}
              <span>
                {busyAction === 'demo'
                  ? 'Preparing Demo Workspace...'
                  : 'Continue as Demo User'}
              </span>
              {busyAction !== 'demo' && <ArrowRight className="h-4 w-4" />}
            </button>

            {isLocalDemoStorage && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDemoSignIn('owner-demo-2')}
                className="w-full rounded-lg border border-slate-800 bg-[#090e1a] px-3 py-1.5 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
              >
                Local Dev: Sign in as Secondary Demo Owner (Isolation Test)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
