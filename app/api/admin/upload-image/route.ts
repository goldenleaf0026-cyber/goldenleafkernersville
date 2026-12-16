import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import { saveUploadedImage } from '@/lib/product-service';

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

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const result = await saveUploadedImage(file.name, file.type, buffer);
    return NextResponse.json({
      success: true,
      url: result.url,
      id: result.id,
      filename: result.filename,
    });
  } catch (error: any) {
    console.error('Image upload error:', error);
    return NextResponse.json(
      { error: error.message || 'Image upload failed' },
      { status: 400 }
    );
  }
}
