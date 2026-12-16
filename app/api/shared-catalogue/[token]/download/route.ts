import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getSharedCatalogueProducts, lookupCatalogueShare } from '@/lib/product-service';
import { generateCatalogueDocx, generateCataloguePdf, generateCatalogueXlsx } from '@/lib/catalogue-documents';
import { checkRateLimit, clientKey } from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

type Format = 'pdf' | 'xlsx' | 'docx';

const formats: Record<Format, { contentType: string; filename: string }> = {
  pdf: { contentType: 'application/pdf', filename: 'golden-leaf-catalogue.pdf' },
  xlsx: { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', filename: 'golden-leaf-catalogue.xlsx' },
  docx: { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', filename: 'golden-leaf-catalogue.docx' },
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const cookieStore = await cookies();
  if (cookieStore.get('gl-age-verified-v2')?.value !== 'yes') {
    return NextResponse.json({ error: 'Age verification is required before downloading the catalogue.' }, { status: 403 });
  }

  const { token } = await params;
  const lookup = await lookupCatalogueShare(token);
  if (!lookup.valid) {
    const message = lookup.reason === 'expired' ? 'This catalogue link has expired.' : lookup.reason === 'revoked' ? 'This catalogue link has been revoked.' : 'This catalogue link is invalid.';
    return NextResponse.json({ error: message }, { status: lookup.reason === 'invalid' ? 404 : 410 });
  }

  const format = new URL(request.url).searchParams.get('format') as Format | null;
  if (!format || !(format in formats)) {
    return NextResponse.json({ error: 'Choose a format: pdf, xlsx or docx.' }, { status: 400 });
  }

  const limit = checkRateLimit(clientKey(request.headers, `catalogue:${format}`), 12, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many download requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfter), 'Cache-Control': 'no-store' } }
    );
  }

  try {
    const products = await getSharedCatalogueProducts();
    const origin = new URL(request.url).origin;
    const bytes =
      format === 'pdf'
        ? await generateCataloguePdf(products, origin)
        : format === 'xlsx'
          ? await generateCatalogueXlsx(products)
          : await generateCatalogueDocx(products, origin);
    const spec = formats[format];
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': spec.contentType,
        'Content-Disposition': `attachment; filename="${spec.filename}"`,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error: any) {
    console.error('[catalogue-download] Failed to generate document', error);
    return NextResponse.json({ error: 'Unable to generate the catalogue. Please try again.' }, { status: 500 });
  }
}
