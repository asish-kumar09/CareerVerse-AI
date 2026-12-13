import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

// In-memory session token for email/password authentication (never persisted to localStorage)
let inMemorySessionToken: string | null = null;

export interface AppAuthUser {
  uid: string;
  email: string;
  displayName: string;
  targetRole?: string;
  provider: 'firebase' | 'password';
}

export function setInMemorySessionToken(token: string | null) {
  inMemorySessionToken = token;
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export async function registerWithEmail(payload: {
  displayName: string;
  email: string;
  password: string;
  targetRole: string;
}): Promise<AppAuthUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'CareerVerse',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Could not create account.');
  }
  if (data.token) {
    inMemorySessionToken = data.token;
  }
  return {
    uid: data.user.uid,
    email: data.user.email,
    displayName: data.user.displayName,
    targetRole: data.user.targetRole,
    provider: 'password',
  };
}

export async function loginWithEmail(payload: {
  email: string;
  password: string;
}): Promise<AppAuthUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'CareerVerse',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Invalid email or password.');
  }
  if (data.token) {
    inMemorySessionToken = data.token;
  }
  return {
    uid: data.user.uid,
    email: data.user.email,
    displayName: data.user.displayName,
    targetRole: data.user.targetRole,
    provider: 'password',
  };
}

export async function fetchServerSession(): Promise<AppAuthUser | null> {
  try {
    const res = await authFetch('/api/auth/me');
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.user?.uid) return null;
    if (data.token) {
      inMemorySessionToken = data.token;
    }
    return {
      uid: data.user.uid,
      email: data.user.email,
      displayName: data.user.displayName,
      targetRole: data.user.targetRole,
      provider: data.user.provider === 'firebase' ? 'firebase' : 'password',
    };
  } catch {
    return null;
  }
}

export async function logOut(): Promise<void> {
  inMemorySessionToken = null;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'CareerVerse' },
    });
  } catch {
    // ignore network failure during logout cleanup
  }
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const fbUser = auth.currentUser;
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'CareerVerse');

  if (fbUser) {
    const token = await fbUser.getIdToken();
    headers.set('Authorization', `Bearer ${token}`);
  } else if (inMemorySessionToken) {
    headers.set('Authorization', `Bearer ${inMemorySessionToken}`);
  }

  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, credentials: 'include', headers });
}
