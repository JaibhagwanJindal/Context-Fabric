'use client';

import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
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

export async function signInWithFirebaseEmail(email, password) {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Firebase Web SDK is not configured.');
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithFirebaseEmail(email, password) {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Firebase Web SDK is not configured.');
  return createUserWithEmailAndPassword(auth, email, password);
}

export async function signInWithFirebaseGoogle() {
  const auth = getFirebaseClientAuth();
  if (!auth) throw new Error('Firebase Web SDK is not configured.');
  const provider = new GoogleAuthProvider();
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
