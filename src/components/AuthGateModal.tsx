import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, Loader2, X } from 'lucide-react';
import {
  loginWithEmail,
  registerWithEmail,
  signInWithGoogle,
  type AppAuthUser,
} from '../lib/firebase.ts';
import { STUDIO_EASE } from './MotionPrimitives.tsx';

interface AuthGateModalProps {
  open: boolean;
  mode: 'login' | 'signup';
  onModeChange: (mode: 'login' | 'signup') => void;
  onClose: () => void;
  onAuthenticated: (user: AppAuthUser, isNewSignup: boolean) => void;
}

const TARGET_ROLES = [
  'Backend Software Engineer',
  'Full-Stack Software Engineer',
  'Frontend Software Engineer',
  'Machine Learning Engineer',
  'Data Engineer',
  'Systems & Cloud Engineer',
];

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  open,
  mode,
  onModeChange,
  onClose,
  onAuthenticated,
}) => {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [targetRole, setTargetRole] = useState(TARGET_ROLES[0]);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    setError(null);
  }, [mode, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      if (displayName.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const user =
        mode === 'signup'
          ? await registerWithEmail({
              displayName: displayName.trim(),
              email: cleanEmail,
              password,
              targetRole,
            })
          : await loginWithEmail({
              email: cleanEmail,
              password,
            });
      setPassword('');
      onAuthenticated(user, mode === 'signup');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      const fbUser = cred.user;
      onAuthenticated(
        {
          uid: fbUser.uid,
          email: fbUser.email || 'student@careerverse.ai',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'Student',
          provider: 'firebase',
        },
        mode === 'signup',
      );
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed. You can also sign in with email and password.');
      } else if (code === 'auth/popup-blocked') {
        setError('Browser blocked the Google popup. Allow popups or use email and password.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Google popup sign-in is not enabled on this host. Please use email and password.');
      } else {
        setError(err instanceof Error ? err.message : 'Could not complete Google sign-in.');
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-dialog-title"
          data-testid="auth-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1419]/50 p-4 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: STUDIO_EASE }}
            className="w-full max-w-[440px] rounded-xl border border-[#E2E6ED] bg-white p-6 shadow-xl sm:p-8"
          >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#525C6A]">CareerVerse AI Account</p>
            <h2
              id="auth-dialog-title"
              className="mt-1 font-display text-2xl font-semibold text-[#0F1419]"
            >
              {mode === 'signup' ? 'Create your workspace' : 'Sign in to continue'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close authentication dialog"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#525C6A] transition-colors hover:bg-[#F1F3F7] hover:text-[#0F1419]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Segmented Mode Switch */}
        <div className="mt-6 grid grid-cols-2 gap-1 rounded-lg bg-[#F1F3F7] p-1">
          <button
            type="button"
            onClick={() => onModeChange('signup')}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'signup'
                ? 'bg-white text-[#0F1419] shadow-xs'
                : 'text-[#525C6A] hover:text-[#0F1419]'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => onModeChange('login')}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-white text-[#0F1419] shadow-xs'
                : 'text-[#525C6A] hover:text-[#0F1419]'
            }`}
          >
            Log In
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="block text-xs font-semibold text-[#0F1419]"
              >
                Full Name
              </label>
              <input
                id="auth-fullname"
                name="displayName"
                type="text"
                autoComplete="name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Aarav Mehta"
                className="mt-1.5 w-full rounded-lg border border-[#CBD3DF] bg-white px-3.5 py-2.5 text-sm text-[#0F1419] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[#0F1419]">
              Email Address
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              className="mt-1.5 w-full rounded-lg border border-[#CBD3DF] bg-white px-3.5 py-2.5 text-sm text-[#0F1419] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold text-[#0F1419]">
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                className="w-full rounded-lg border border-[#CBD3DF] bg-white py-2.5 pl-3.5 pr-10 text-sm text-[#0F1419] placeholder:text-[#8A94A6] focus:border-[#1D4ED8] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#525C6A] hover:text-[#0F1419]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-target-role"
                className="block text-xs font-semibold text-[#0F1419]"
              >
                Target Role
              </label>
              <select
                id="auth-target-role"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#CBD3DF] bg-white px-3.5 py-2.5 text-sm text-[#0F1419] focus:border-[#1D4ED8] focus:outline-none"
              >
                {TARGET_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || googleSubmitting}
            className="cv-btn-3d flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'signup' ? 'Create Account & Enter Workspace' : 'Sign In to Workspace'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E2E6ED]" />
          <span className="text-xs text-[#525C6A]">or</span>
          <div className="h-px flex-1 bg-[#E2E6ED]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={submitting || googleSubmitting}
          className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#CBD3DF] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F1419] transition-colors hover:border-[#0F1419] hover:bg-[#F8F9FB] disabled:opacity-60"
        >
          {googleSubmitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.94-2.91l-3.88-3.02c-1.08.72-2.46 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.12A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.26A7.18 7.18 0 0 1 4.9 12c0-.79.14-1.55.38-2.26V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.12Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.78c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.12c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
          )}
          Continue with Google
        </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
