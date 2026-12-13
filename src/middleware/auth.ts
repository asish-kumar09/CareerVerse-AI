import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { parseCookieHeader, verifySessionToken } from '../utils/auth-security.ts';

export const SESSION_COOKIE_NAME = 'cv_session';

export interface AuthenticatedUser {
  uid: string;
  email?: string;
  name?: string;
  authProvider: 'firebase' | 'password';
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function hasSafeCsrfProof(req: Request): boolean {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with'] === 'CareerVerse') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function resolveAuthenticatedUser(req: Request): Promise<AuthenticatedUser | null> {
  // 1. Check Authorization: Bearer <token> (preferred, immune to CSRF)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      if (token.startsWith('cv1.')) {
        const session = verifySessionToken(token);
        if (session) {
          return {
            uid: session.uid,
            email: session.email,
            name: session.name,
            authProvider: 'password',
          };
        }
      } else {
        try {
          const decoded = await adminAuth.verifyIdToken(token);
          return {
            uid: decoded.uid,
            email: decoded.email,
            name: decoded.name,
            authProvider: 'firebase',
          };
        } catch {
          return null;
        }
      }
    }
  }

  // 2. Fallback to HttpOnly session cookie (for seamless page reload persistence)
  const cookies = parseCookieHeader(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    if (!hasSafeCsrfProof(req)) return null;
    const session = verifySessionToken(cookieToken);
    if (session) {
      return {
        uid: session.uid,
        email: session.email,
        name: session.name,
        authProvider: 'password',
      };
    }
  }

  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = await resolveAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access your workspace.' });
    return;
  }
  req.user = user;
  next();
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const user = await resolveAuthenticatedUser(req);
  if (user) {
    req.user = user;
  }
  next();
};
