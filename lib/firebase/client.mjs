'use client';

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';

const envFirebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '',
};

let runtimeFirebaseConfig = null;

export function setRuntimeFirebaseConfig(config) {
  if (config?.apiKey && config?.projectId) {
    runtimeFirebaseConfig = config;
  }
}

function getEffectiveConfig() {
  if (envFirebaseConfig.apiKey && envFirebaseConfig.projectId) {
    return envFirebaseConfig;
  }
  return runtimeFirebaseConfig;
}

export function isFirebaseClientConfigured() {
  const cfg = getEffectiveConfig();
  return Boolean(cfg?.apiKey && cfg?.projectId);
}

export function getFirebaseClientAuth() {
  const cfg = getEffectiveConfig();
  if (!cfg?.apiKey || !cfg?.projectId) {
    return null;
  }
  const app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  return getAuth(app);
}

/**
 * Translates Firebase Auth error codes into safe, user-friendly messages
 * without exposing raw Firebase internal diagnostics.
 */
export function formatFirebaseAuthError(err) {
  const code = String(err?.code || '');
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a stronger password (at least 6 characters).';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Complete or close it and try again.';
    case 'auth/unauthorized-domain':
      return 'Google sign-in is not yet authorized for this domain. Please contact the workspace administrator.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is currently disabled on this deployment.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network connection error while contacting authentication servers. Check your connection and retry.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    default:
      return 'Authentication could not be completed. Please try again.';
  }
}

export async function signInWithFirebaseEmail(email, password) {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Authentication service is not configured.');
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function registerWithFirebaseEmail(email, password) {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Authentication service is not configured.');
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function sendFirebasePasswordReset(email) {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Authentication service is not configured.');
  return sendPasswordResetEmail(auth, email.trim());
}

export async function signInWithFirebaseGoogle() {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Authentication service is not configured.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export async function signOutFirebase() {
  const auth = getFirebaseClientAuth();
  if (auth) {
    await signOut(auth);
  }
}

export function subscribeFirebaseAuth(callback) {
  const auth = getFirebaseClientAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}
