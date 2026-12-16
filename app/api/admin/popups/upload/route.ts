import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/session';
import { mediaTypes, mediaLimits } from '@/lib/popup-config';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({error: 'Connect Vercel Blob storage first.'}, {status:503});
  try {
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (pathname) => {
        if (!await getCurrentAdmin()) throw new Error('Admin access required');
        const match = /^popups\/(video|image)\/[a-zA-Z0-9_-]{1,100}\.([a-z0-9]+)$/.exec(pathname);
        if (!match) throw new Error('Invalid upload path');
        const kind = match[1] as 'video' | 'image';
        if (!(kind === 'video' ? ['mp4','webm'] : ['jpg','jpeg','png','webp','gif']).includes(match[2])) throw new Error('Unsupported file');
        return {allowedContentTypes: mediaTypes[kind], maximumSizeInBytes: mediaLimits[kind], addRandomSuffix: true};
      },
      onUploadCompleted: async () => { /* Settings are published only by the authenticated Save request. */ },
    });
    return NextResponse.json(result);
  } catch (e) { return NextResponse.json({error: e instanceof Error ? e.message : 'Upload failed'}, {status:400}); }
}
