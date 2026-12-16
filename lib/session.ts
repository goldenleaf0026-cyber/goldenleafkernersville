import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigError';
  }
}

export function adminAuthUnavailableResponse() {
  return NextResponse.json(
    { error: 'Authentication is not configured on this server.' },
    { status: 500 }
  );
}

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  role: string;
}

export interface SessionData {
  user?: SessionUser;
  isLoggedIn: boolean;
}

const DEV_SESSION_SECRET = 'golden-leaf-local-dev-only-fallback-secret-not-for-production-000';

function getSessionPassword(): string {
  const secret = process.env.SESSION_SECRET;
  const isProduction =
    process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
  if (isProduction) {
    if (!secret || secret.length < 32) {
      throw new AuthConfigError(
        'SESSION_SECRET must be configured in production and be at least 32 characters long.'
      );
    }
    return secret;
  }
  if (secret && secret.length >= 32) {
    return secret;
  }
  if (secret) {
    console.warn('[session] SESSION_SECRET is shorter than 32 characters; using development fallback secret.');
  }
  return DEV_SESSION_SECRET;
}

export const sessionOptions = {
  cookieName: 'gl_admin_session',
  cookieOptions: {
    secure:
      process.env.NODE_ENV === 'production' || !!process.env.VERCEL,
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: '/',
  },
};

export async function getSession() {
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, {
    ...sessionOptions,
    password: getSessionPassword(),
  });
}

export async function getCurrentAdmin(): Promise<SessionUser | null> {
  const session = await getSession();
  if (!session.isLoggedIn || !session.user) return null;
  if (session.user.role !== 'ADMIN') return null;
  return session.user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const admin = await getCurrentAdmin();
  if (!admin) {
    throw new Error('Unauthorized: Admin access required');
  }
  return admin;
}
