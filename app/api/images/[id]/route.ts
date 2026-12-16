import { NextRequest, NextResponse } from 'next/server';
import { getUploadedImage } from '@/lib/product-service';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!id) {
    return new NextResponse('Image ID required', { status: 400 });
  }

  const image = await getUploadedImage(id);
  if (!image) {
    return new NextResponse('Image not found', { status: 404 });
  }

  try {
    const buffer = Buffer.from(image.data, 'base64');
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': image.mimeType || 'image/jpeg',
        'Content-Length': buffer.length.toString(),
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Error serving image:', error);
    return new NextResponse('Error rendering image', { status: 500 });
  }
}
