import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { readPopups } from '@/lib/popup-service';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  const headers = {'Cache-Control': 'private, no-store'};
  if ((await cookies()).get('gl-age-verified-v2')?.value !== 'yes') return NextResponse.json({popups: []}, {headers});
  try {
    const config = await readPopups();
    const popups = (['video','image'] as const).filter(k => config[k].enabled && config[k].url).map(kind => ({kind, ...config[kind]}));
    return NextResponse.json({popups}, {headers});
  } catch (e) { console.error('Popup settings unavailable', e); return NextResponse.json({popups: []}, {headers}); }
}
