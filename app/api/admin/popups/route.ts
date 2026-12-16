import { NextResponse } from 'next/server';
import { getCurrentAdmin } from '@/lib/session';
import { readPopups, savePopups } from '@/lib/popup-service';
import { popupConfigSchema, popupKinds, originalVideo, mediaTypes, mediaLimits } from '@/lib/popup-config';
import { head } from '@vercel/blob';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = {'Cache-Control': 'no-store'};
export async function GET() {
  try {
    if (!await getCurrentAdmin()) return NextResponse.json({error: 'Unauthorized'}, {status: 401, headers});
    return NextResponse.json({config: await readPopups(), uploadsAvailable: !!process.env.BLOB_READ_WRITE_TOKEN}, {headers});
  } catch (e) { console.error('Popup read failed', e); return NextResponse.json({error: 'Unable to load popup settings. Check database configuration.'}, {status: 500, headers}); }
}
export async function PUT(request: Request) {
  try {
    if (!await getCurrentAdmin()) return NextResponse.json({error: 'Unauthorized'}, {status: 401, headers});
    if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin) return NextResponse.json({error:'Invalid origin'}, {status:403, headers});
    const parsed = popupConfigSchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({error: parsed.error.issues[0]?.message || 'Invalid settings'}, {status: 400, headers});
    const old = await readPopups();
    for (const kind of popupKinds) {
      const url = parsed.data[kind].url;
      if (url && url !== originalVideo && url !== old[kind].url) {
        if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({error:'Blob storage is not configured.'}, {status:503, headers});
        try {
          const blob = await head(url);
          if (!mediaTypes[kind].includes(blob.contentType) || blob.size > mediaLimits[kind]) throw new Error('Invalid file');
        } catch { return NextResponse.json({error:`The ${kind} file could not be verified. Upload it again.`}, {status:400, headers}); }
      }
    }
    return NextResponse.json({config: await savePopups(parsed.data)}, {headers});
  } catch (e) { console.error('Popup save failed', e); return NextResponse.json({error: 'Unable to save popup settings.'}, {status:500, headers}); }
}
