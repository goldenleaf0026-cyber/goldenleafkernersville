import { NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';

export async function GET() {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error('[admin-auth] SESSION_SECRET is missing or invalid in this environment');
      return adminAuthUnavailableResponse();
    }
    throw error;
  }
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ user: admin });
}
