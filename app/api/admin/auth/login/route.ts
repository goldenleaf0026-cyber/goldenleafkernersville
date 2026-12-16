import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSession } from '@/lib/session';
import {
  findAdminByEmail,
  ensureDefaultAdminExists,
} from '@/lib/product-service';

function isMongoConnectivityError(err: unknown): boolean {
  const e = err as any;
  const code = String(e?.code || '');
  const name = String(e?.name || '');
  const message = String(e?.message || '');
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === 'ENOTFOUND') return true;
  if (name === 'MongoServerSelectionError' || name === 'MongoNetworkError' || name === 'MongoNetworkTimeoutError') return true;
  if (message.includes('querySrv')) return true;
  if (message.includes('MONGODB_URI is not configured')) return true;
  return false;
}

export async function POST(request: NextRequest) {
  let isForm = false;
  try {
    let email = '';
    let password = '';
    const contentType = request.headers.get('content-type') || '';
    isForm =
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data');

    if (isForm) {
      const formData = await request.formData();
      email = ((formData.get('email') || formData.get('username') || '') as string).trim();
      password = ((formData.get('password') as string) || '');
    } else {
      const body = await request.json();
      email = (body.email || body.username || '').trim();
      password = body.password || '';
    }

    if (!email || !password) {
      if (isForm) {
        return NextResponse.redirect(new URL('/admin/login?error=missing_credentials', request.url), 303);
      }
      return NextResponse.json(
        { error: 'Email or username and password are required' },
        { status: 400 }
      );
    }

    // Bootstrap an initial admin only when INITIAL_ADMIN_EMAIL/PASSWORD are explicitly set
    // and no admin exists yet; otherwise this is a no-op.
    await ensureDefaultAdminExists();

    const user = await findAdminByEmail(email);
    if (!user) {
      if (isForm) {
        return NextResponse.redirect(new URL('/admin/login?error=invalid_credentials', request.url), 303);
      }
      return NextResponse.json(
        { error: 'Invalid admin credentials' },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      if (isForm) {
        return NextResponse.redirect(new URL('/admin/login?error=deactivated', request.url), 303);
      }
      return NextResponse.json(
        { error: 'Account is deactivated. Contact the system administrator.' },
        { status: 403 }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      if (isForm) {
        return NextResponse.redirect(new URL('/admin/login?error=invalid_credentials', request.url), 303);
      }
      return NextResponse.json(
        { error: 'Invalid admin credentials' },
        { status: 401 }
      );
    }

    // Save Iron Session
    const session = await getSession();
    session.user = {
      id: user.id,
      email: user.email,
      name: user.name || 'Store Administrator',
      role: user.role,
    };
    session.isLoggedIn = true;
    await session.save();

    if (isForm) {
      return NextResponse.redirect(new URL('/admin', request.url), 303);
    }

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    if (isMongoConnectivityError(error)) {
      if (isForm) {
        return NextResponse.redirect(new URL('/admin/login?error=server_error', request.url), 303);
      }
      return NextResponse.json(
        { error: 'Authentication service is temporarily unavailable. Please try again.' },
        { status: 503 }
      );
    }
    if (isForm) {
      return NextResponse.redirect(
        new URL('/admin/login?error=server_error', request.url),
        303
      );
    }
    return NextResponse.json(
      { error: 'Authentication failed. Please try again.' },
      { status: 500 }
    );
  }
}
