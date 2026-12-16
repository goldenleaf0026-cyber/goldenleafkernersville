import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import { validateImageUpload, safeImagePathname } from '@/lib/server/image-upload-policy';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(request: NextRequest) {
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
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: 'Blob storage is not configured (BLOB_READ_WRITE_TOKEN missing)' }, { status: 503 });
  }

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  const baseName = (formData.get('name') as string | null) ?? file?.name ?? '';
  const category = formData.get('category') === 'store-gallery' ? 'store-gallery' : 'products';

  if (!file) {
    return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const check = validateImageUpload({ fileName: file.name, contentType: file.type, sizeBytes: buffer.length, buffer });
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  let pathname: string;
  try {
    pathname = safeImagePathname(category, baseName.replace(/\.[^.]+$/, ''), check.value.extension);
  } catch {
    return NextResponse.json({ error: 'Filename is not usable; provide a name with letters or numbers' }, { status: 400 });
  }

  try {
    const blob = await put(pathname, buffer, {
      access: 'public',
      contentType: check.value.contentType,
      addRandomSuffix: true,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return NextResponse.json({ success: true, url: blob.url, pathname: blob.pathname, contentType: check.value.contentType, sizeBytes: check.value.sizeBytes });
  } catch (error: any) {
    console.error('Blob upload failed:', error?.message);
    return NextResponse.json({ error: 'Upload to blob storage failed' }, { status: 502 });
  }
}
