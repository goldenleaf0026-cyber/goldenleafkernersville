import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import { getAdminProducts } from '@/lib/product-service';
import { generateCatalogueDocx, generateCataloguePdf, generateCatalogueXlsx } from '@/lib/catalogue-documents';
import { checkRateLimit, clientKey } from '@/lib/server/rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

type Format = 'pdf' | 'xlsx' | 'docx';
const formats: Record<Format, { contentType: string; ext: string }> = {
  pdf: { contentType: 'application/pdf', ext: 'pdf' },
  xlsx: { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
  docx: { contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx' },
};

export async function POST(request: NextRequest) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    if (error instanceof AuthConfigError) return adminAuthUnavailableResponse();
    throw error;
  }
  if (!admin) return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });

  const limit = checkRateLimit(clientKey(request.headers, `admin-export:${admin.id}`), 10, 10 * 60 * 1000);
  if (!limit.allowed) return NextResponse.json({ error: 'Too many export requests. Please try again shortly.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter), 'Cache-Control': 'no-store' } });

  let body: { format?: string; ids?: unknown; scope?: string } = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid export request.' }, { status: 400 }); }
  const format = body.format as Format;
  if (!format || !(format in formats)) return NextResponse.json({ error: 'Choose a format: pdf, xlsx or docx.' }, { status: 400 });

  let ids: string[] | null = null;
  if (body.scope !== 'all') {
    if (!Array.isArray(body.ids) || body.ids.length === 0 || body.ids.length > 500 || body.ids.some((id) => typeof id !== 'string' || !id)) {
      return NextResponse.json({ error: 'Select products to export or choose all products.' }, { status: 400 });
    }
    ids = [...new Set(body.ids)];
  }

  try {
    const products = await getAdminProducts();
    const selected = ids ? products.filter((p) => ids!.includes(p.id)) : products;
    if (ids && selected.length === 0) return NextResponse.json({ error: 'No matching products found for export.' }, { status: 404 });
    const exportRows = selected.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      price: p.price,
      imageUrl: p.imageUrl || undefined,
      brand: p.brand || 'Golden Leaf',
      category: p.category,
      availability: !p.isActive ? 'INACTIVE' : p.stockQuantity <= 0 ? 'OUT_OF_STOCK' : p.stockQuantity <= (p.lowStockThreshold ?? 5) ? 'LOW_STOCK' : 'IN_STOCK',
      stockQuantity: p.stockQuantity,
    } as const));
    const origin = new URL(request.url).origin;
    const bytes = format === 'pdf' ? await generateCataloguePdf(exportRows, origin, 'inventory')
      : format === 'xlsx' ? await generateCatalogueXlsx(exportRows, 'inventory')
      : await generateCatalogueDocx(exportRows, origin, 'inventory');
    const stamp = new Date().toISOString().slice(0, 10);
    const name = `GoldenLeaf_Admin_Products_${body.scope === 'all' ? 'All' : 'Selected'}_${stamp}.${formats[format].ext}`;
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': formats[format].contentType,
        'Content-Disposition': `attachment; filename="${name}"`,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'no-store, private, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error: any) {
    console.error('[admin-export] Failed to generate export', error);
    return NextResponse.json({ error: 'Unable to generate the product export. Please try again.' }, { status: 500 });
  }
}
