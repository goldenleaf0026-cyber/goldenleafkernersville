import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import { createProduct, getAdminProducts } from '@/lib/product-service';
import { IMPORT_BATCH_SIZE, MAX_IMPORT_ROWS, MAX_WORKBOOK_BYTES, importRowSchema, makeInventoryWorkbook, readInventoryWorkbook, type ImportResult } from '@/lib/inventory-spreadsheet';
import { checkRateLimit, clientKey } from '@/lib/server/rate-limit';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const noStore = { 'Cache-Control': 'no-store, private' };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: noStore });
const download = (bytes: Buffer, name: string) => new NextResponse(new Uint8Array(bytes), { headers: { ...noStore, 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${name}"`, 'X-Content-Type-Options': 'nosniff' } });
const stamp = () => new Date().toISOString().slice(0, 10);

export async function GET(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail('Admin access required.', 401);
    const limited = checkRateLimit(clientKey(request.headers, `inventory-sheet-download:${admin.id}`), 30, 60000);
    if (!limited.allowed) return fail('Too many downloads. Try again shortly.', 429);
    const mode = request.nextUrl.searchParams.get('mode');
    if (mode === 'template') {
      const rows = Number(request.nextUrl.searchParams.get('rows') || '100');
      if (!Number.isInteger(rows) || rows < 1 || rows > MAX_IMPORT_ROWS) return fail(`Choose 1–${MAX_IMPORT_ROWS} rows.`);
      return download(await makeInventoryWorkbook(null, rows), `GoldenLeaf_Product_Template_${rows}.xlsx`);
    }
    if (mode === 'export') {
      return download(await makeInventoryWorkbook(await getAdminProducts()), `GoldenLeaf_Inventory_${stamp()}.xlsx`);
    }
    return fail('Unknown download mode.');
  } catch (error) {
    if (error instanceof AuthConfigError) return adminAuthUnavailableResponse();
    console.error('[inventory-sheet] download', error);
    return fail('Could not generate workbook.', 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await getCurrentAdmin();
    if (!admin) return fail('Admin access required.', 401);
    // Reject cross-origin browser submissions as well as unauthenticated requests.
    const origin = request.headers.get('origin');
    if (origin && origin !== request.nextUrl.origin && new URL(origin).host !== request.headers.get('host')) return fail('Invalid request origin.', 403);
    const length = Number(request.headers.get('content-length') || '0');
    if (length > MAX_WORKBOOK_BYTES + 65536) return fail('Workbook must be 3 MiB or smaller.', 413);
    const action = request.nextUrl.searchParams.get('action');
    if (action === 'preview') {
      if (!checkRateLimit(clientKey(request.headers, `inventory-sheet-preview:${admin.id}`), 12, 60000).allowed) return fail('Too many previews. Try again shortly.', 429);
      const form = await request.formData();
      const file = form.get('file');
      if (!file || typeof file === 'string' || !file.name.toLowerCase().endsWith('.xlsx')) return fail('Choose an Excel .xlsx workbook.');
      if (file.size > MAX_WORKBOOK_BYTES) return fail('Workbook must be 3 MiB or smaller.', 413);
      const products = await getAdminProducts();
      try {
        const result = await readInventoryWorkbook(await file.arrayBuffer(), new Set(products.map(p => p.sku.trim().toUpperCase())));
        return NextResponse.json(result, { headers: noStore });
      } catch (error) { return fail(error instanceof Error ? error.message.slice(0, 300) : 'Could not read Excel file.'); }
    }
    if (action === 'export') {
      if (!checkRateLimit(clientKey(request.headers, `inventory-sheet-download:${admin.id}`), 30, 60000).allowed) return fail('Too many downloads.', 429);
      const parsed = z.object({ ids: z.array(z.string().max(200)).max(10000) }).safeParse(await request.json());
      if (!parsed.success || !parsed.data.ids.length) return fail('No products selected.');
      const ids = new Set(parsed.data.ids);
      const products = (await getAdminProducts()).filter(p => ids.has(p.id));
      return download(await makeInventoryWorkbook(products), `GoldenLeaf_Filtered_Inventory_${stamp()}.xlsx`);
    }
    if (action === 'import') {
      if (!checkRateLimit(clientKey(request.headers, `inventory-sheet-import:${admin.id}`), 150, 60000).allowed) return fail('Too many import requests. Retry after a minute.', 429);
      const parsed = z.object({ rows: z.array(importRowSchema).min(1).max(IMPORT_BATCH_SIZE) }).safeParse(await request.json());
      if (!parsed.success) return fail('Invalid import rows. Preview the workbook again.');
      const result: ImportResult = { created: 0, skipped: [], errors: [] };
      const existing = new Set((await getAdminProducts()).map(p => p.sku.trim().toUpperCase()));
      for (const { row, product } of parsed.data.rows) {
        const sku = product.sku;
        if (existing.has(sku)) { result.skipped.push({ row, sku, message: 'SKU already exists; unchanged.' }); continue; }
        try {
          await createProduct(product, { id: admin.id, name: admin.name || admin.email });
          existing.add(sku);
          result.created++;
        } catch (error) {
          const message = error instanceof Error ? error.message : '';
          if (/already exists|duplicate key/i.test(message)) result.skipped.push({ row, sku, message: 'SKU already exists; unchanged.' });
          else { console.error('[inventory-sheet] create failed', sku, error); result.errors.push({ row, sku, message: 'Product could not be saved. Check inventory and retry.' }); }
        }
      }
      return NextResponse.json(result, { headers: noStore });
    }
    return fail('Unknown spreadsheet action.');
  } catch (error) {
    if (error instanceof AuthConfigError) return adminAuthUnavailableResponse();
    console.error('[inventory-sheet] request', error);
    return fail('Spreadsheet request failed. Check your connection and try again.', 500);
  }
}
