import crypto from 'node:crypto';

export interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

export interface AuthValidationResult {
  valid: boolean;
  error?: string;
  normalizedEmail?: string;
  cleanName?: string;
  cleanTargetRole?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SCRYPT_KEYLEN = 64;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Read from process.env when configured, falling back to an ephemeral per-boot CSPRNG secret.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(overrideSecret?: string): string {
  if (overrideSecret && overrideSecret.length >= 16) return overrideSecret;
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  return EPHEMERAL_SECRET;
}

export function normalizeEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function validateRegistrationInput(input: {
  displayName?: unknown;
  email?: unknown;
  password?: unknown;
  targetRole?: unknown;
}): AuthValidationResult {
  const cleanName = typeof input.displayName === 'string' ? input.displayName.trim() : '';
  const normalizedEmail = typeof input.email === 'string' ? normalizeEmail(input.email) : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const cleanTargetRole =
    typeof input.targetRole === 'string' && input.targetRole.trim().length > 0
      ? input.targetRole.trim().slice(0, 80)
      : 'Backend Software Engineer';

  if (cleanName.length < 2 || cleanName.length > 80) {
    return { valid: false, error: 'Please enter your full name (2 to 80 characters).' };
  }
  if (!EMAIL_PATTERN.test(normalizedEmail) || normalizedEmail.length > 160) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 8 || password.length > 128) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }

  return {
    valid: true,
    normalizedEmail,
    cleanName,
    cleanTargetRole,
  };
}

export function validateLoginInput(input: {
  email?: unknown;
  password?: unknown;
}): AuthValidationResult {
  const normalizedEmail = typeof input.email === 'string' ? normalizeEmail(input.email) : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    return { valid: false, error: 'Please enter a valid email address.' };
  }
  if (password.length < 1 || password.length > 128) {
    return { valid: false, error: 'Please enter your password.' };
  }
  return { valid: true, normalizedEmail };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function signSessionToken(
  user: { uid: string; email: string; name: string },
  secretOverride?: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): string {
  const payload: SessionPayload = {
    uid: user.uid,
    email: user.email,
    name: user.name,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret(secretOverride))
    .update(encodedPayload)
    .digest('base64url');
  return `cv1.${encodedPayload}.${sig}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  secretOverride?: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'cv1') return null;
  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret(secretOverride))
      .update(encodedPayload)
      .digest('base64url');
    const a = Buffer.from(providedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as SessionPayload;
    if (!parsed.uid || !parsed.email || typeof parsed.exp !== 'number') return null;
    if (parsed.exp <= nowSeconds) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}
