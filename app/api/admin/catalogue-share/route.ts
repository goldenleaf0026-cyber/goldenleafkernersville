import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import { isMongoBackend } from '@/lib/data-backend';
import {
  createCatalogueShare,
  listCatalogueShares,
  revokeCatalogueShare,
} from '@/lib/product-service';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  try {
    return await getCurrentAdmin();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error('[admin-auth] SESSION_SECRET is missing or invalid in this environment');
      return { errorResponse: adminAuthUnavailableResponse() };
    }
    throw error;
  }
}

function backendCheck() {
  if (isMongoBackend()) return null;
  return NextResponse.json(
    { error: 'Shareable catalogues are available only with the MongoDB backend.' },
    { status: 503 }
  );
}

export async function GET() {
  const auth = await requireAdmin();
  if (auth && 'errorResponse' in auth) return auth.errorResponse;
  if (!auth) return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });

  const unavailable = backendCheck();
  if (unavailable) return unavailable;

  try {
    const shares = await listCatalogueShares();
    return NextResponse.json({ shares });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to load catalogue links' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth && 'errorResponse' in auth) return auth.errorResponse;
  if (!auth) return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });

  const unavailable = backendCheck();
  if (unavailable) return unavailable;

  let body: { rotateFromId?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  if (body.rotateFromId !== undefined && (typeof body.rotateFromId !== 'string' || !body.rotateFromId)) {
    return NextResponse.json({ error: 'Invalid link to replace.' }, { status: 400 });
  }

  try {
    const { share, token } = await createCatalogueShare({
      createdBy: auth.id,
      createdByName: auth.name || auth.email,
    });
    if (body.rotateFromId) await revokeCatalogueShare(body.rotateFromId);
    const url = new URL(`/shared-catalogue/${token}`, request.url).toString();
    return NextResponse.json({ share, url }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to create catalogue link' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAdmin();
  if (auth && 'errorResponse' in auth) return auth.errorResponse;
  if (!auth) return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });

  const unavailable = backendCheck();
  if (unavailable) return unavailable;

  let body: { id?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'A link id is required.' }, { status: 400 });
  }
  if (!body.id || typeof body.id !== 'string') {
    return NextResponse.json({ error: 'A link id is required.' }, { status: 400 });
  }

  try {
    const revoked = await revokeCatalogueShare(body.id);
    if (!revoked) return NextResponse.json({ error: 'Link not found or already revoked.' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to revoke catalogue link' }, { status: 500 });
  }
}
