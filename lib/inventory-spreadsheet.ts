import { z } from 'zod';
import type { AdminProduct } from './product-service';

export const MAX_IMPORT_ROWS = 1000;
export const IMPORT_BATCH_SIZE = 10;
export const MAX_WORKBOOK_BYTES = 3 * 1024 * 1024;
export const columns = [
  { header: 'No.', key: 'number', width: 8 },
  { header: 'SKU', key: 'sku', width: 22 },
  { header: 'Product Name', key: 'name', width: 40 },
  { header: 'Brand', key: 'brand', width: 24 },
  { header: 'Category', key: 'category', width: 24 },
  { header: 'Price (USD)', key: 'price', width: 16 },
  { header: 'Stock Quantity', key: 'initialStock', width: 17 },
  { header: 'Low Stock Threshold', key: 'lowStockThreshold', width: 20 },
  { header: 'Active', key: 'isActive', width: 12 },
  { header: 'Image URL', key: 'imageUrl', width: 42 },
  { header: 'Tag', key: 'tag', width: 22 },
  { header: 'Description', key: 'description', width: 42 },
] as const;

const skuSchema = z.string().trim().min(1, 'SKU is required').max(100).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, 'SKU must use letters, numbers, dots, underscores or hyphens').transform(s => s.toUpperCase());
const imageSchema = z.string().trim().max(2048).refine(s => {
  if (!s) return true;
  if (s.startsWith('/') && !s.startsWith('//') && !s.includes('\\') && !/[\x00-\x20]/.test(s)) return true;
  try { const u = new URL(s); return u.protocol === 'https:' && !u.username && !u.password; } catch { return false; }
}, 'Image URL must be HTTPS or a local /image path');
const quantity = z.number().int().min(0).max(10000000);
export const productRowSchema = z.object({
  sku: skuSchema,
  name: z.string().trim().min(1, 'Product name is required').max(300),
  brand: z.string().trim().max(150),
  category: z.string().trim().min(1, 'Category is required').max(150),
  price: z.number().finite().min(0).max(1000000).refine(n => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use at most two decimal places'),
  initialStock: quantity,
  lowStockThreshold: quantity,
  isActive: z.boolean(),
  imageUrl: imageSchema,
  tag: z.string().trim().max(150),
  description: z.string().trim().max(5000),
});
export const importRowSchema = z.object({ row: z.number().int().min(2).max(100001), product: productRowSchema });
export type ImportRow = z.infer<typeof importRowSchema>;
export type RowIssue = { row: number; sku: string; message: string };
export type PreviewResult = { rows: ImportRow[]; errors: RowIssue[]; skipped: RowIssue[]; total: number };
export type ImportResult = { created: number; skipped: RowIssue[]; errors: RowIssue[] };

const instructions = [
  ['GOLDEN LEAF | Inventory spreadsheet', ''],
  ['How to use', 'Fill the Products sheet, save as .xlsx, then preview and import in the admin dashboard.'],
  ['Required', 'SKU, Product Name, Category and Price (USD). Use a unique SKU for each product.'],
  ['SKU', 'Enter as text to preserve leading zeros. Use letters, numbers, dots, underscores and hyphens.'],
  ['Price (USD)', 'Enter a non-negative number with up to two decimal places. No currency symbol is needed.'],
  ['Stock Quantity', 'Whole number, 0 or higher. Blank defaults to 0.'],
  ['Low Stock Threshold', 'Whole number, 0 or higher. Blank defaults to 5.'],
  ['Active', 'Yes or No. Blank defaults to Yes. No hides a product.'],
  ['Brand', 'Blank defaults to Golden Leaf. Category may be a new or existing category.'],
  ['Image URL', 'Optional HTTPS image URL or existing local /images/... path. Embedded Excel pictures are not imported.'],
  ['Tag / Description', 'Optional text.'],
  ['Duplicates', 'Existing SKUs and repeated SKUs in the file are skipped. Import adds new products only.'],
  ['Import limit', 'Up to 1,000 populated rows and 3 MiB per workbook. Split larger lists.'],
  ['Important', 'Do not change the column headings. Blank rows are ignored. Formulas are not accepted.'],
] as const;

export async function makeInventoryWorkbook(products: AdminProduct[] | null, count = 100): Promise<Buffer> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Golden Leaf';
  const sheet = workbook.addWorksheet('Products');
  sheet.columns = columns.map(c => ({ ...c }));
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = 'A1:L1';
  sheet.getRow(1).height = 28;
  sheet.getRow(1).eachCell(cell => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF202020' } };
    cell.font = { bold: true, color: { argb: 'FFFFD875' }, size: 11 };
    cell.alignment = { vertical: 'middle' };
  });
  const length = products ? products.length : count;
  for (let i = 0; i < length; i++) {
    const p = products?.[i];
    const row = sheet.addRow(p ? {
      number: i + 1, sku: p.sku, name: p.name, brand: p.brand, category: p.category,
      price: p.price, initialStock: p.stockQuantity, lowStockThreshold: p.lowStockThreshold,
      isActive: p.isActive ? 'Yes' : 'No', imageUrl: p.imageUrl || '', tag: p.tag || '', description: p.description || '',
    } : { number: i + 1 });
    row.height = 19;
    for (let c = 1; c <= columns.length; c++) {
      const cell = row.getCell(c);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 ? 'FFF8F5EC' : 'FFFFFFFF' } };
      cell.font = { color: { argb: c === 1 ? 'FF777777' : 'FF202020' }, size: 10 };
      cell.alignment = { vertical: 'middle' };
    }
    row.getCell('sku').numFmt = '@';
    row.getCell('price').numFmt = '0.00';
    row.getCell('initialStock').numFmt = '0';
    row.getCell('lowStockThreshold').numFmt = '0';
    row.getCell('isActive').dataValidation = { type: 'list', allowBlank: true, formulae: ['"Yes,No"'], showErrorMessage: true, error: 'Choose Yes or No.' };
  }
  const guide = workbook.addWorksheet('Instructions');
  guide.columns = [{ width: 26 }, { width: 100 }];
  for (const pair of instructions) guide.addRow([...pair]);
  guide.mergeCells('A1:B1');
  guide.getRow(1).height = 27;
  guide.getRow(1).eachCell(cell => { cell.font = { bold: true, color: { argb: 'FFFFD875' }, size: 12 }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF202020' } }; });
  guide.eachRow((row, i) => { if (i > 1) { row.height = 32; row.getCell(1).font = { bold: true }; row.getCell(2).alignment = { wrapText: true, vertical: 'middle' }; } });
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

const normaliseHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const aliases: Record<string, string> = { name: 'name', productname: 'name', sku: 'sku', brand: 'brand', category: 'category', price: 'price', priceusd: 'price', stockquantity: 'initialStock', stock: 'initialStock', initialstock: 'initialStock', lowstockthreshold: 'lowStockThreshold', active: 'isActive', isactive: 'isActive', imageurl: 'imageUrl', tag: 'tag', description: 'description' };

function scalar(value: unknown): string | number | boolean {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'object' && value !== null) {
    const v = value as Record<string, unknown>;
    if ('formula' in v || 'sharedFormula' in v) throw new Error('Formulas are not accepted. Paste values instead.');
    if (typeof v.hyperlink === 'string') return v.hyperlink;
    if (Array.isArray(v.richText)) return v.richText.map(part => String(part?.text ?? '')).join('');
  }
  throw new Error('Unsupported cell value. Use plain text or numbers.');
}
const text = (v: unknown) => String(v ?? '').trim();
function number(v: unknown, fallback?: number) {
  const s = text(v);
  if (!s) return fallback ?? NaN;
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN;
}
function active(v: unknown) {
  const s = text(v).toLowerCase();
  if (['', 'yes', 'true', '1', 'active'].includes(s)) return true;
  if (['no', 'false', '0', 'inactive'].includes(s)) return false;
  return undefined;
}

export async function readInventoryWorkbook(bytes: ArrayBuffer, existing: Set<string>): Promise<PreviewResult> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.getWorksheet('Products');
  if (!sheet) throw new Error('The workbook must contain a Products sheet. Download the inventory template.');
  if (sheet.rowCount > 100001 || sheet.columnCount > 100) throw new Error('Workbook dimensions exceed the supported limit.');
  const mapping = new Map<number, string>();
  sheet.getRow(1).eachCell((cell, col) => {
    const normalized = normaliseHeader(text(scalar(cell.value)));
    const key = Object.prototype.hasOwnProperty.call(aliases, normalized) ? aliases[normalized] : undefined;
    if (key) {
      if ([...mapping.values()].includes(key)) throw new Error(`Duplicate column: ${cell.text}`);
      mapping.set(col, key);
    }
  });
  for (const key of ['sku', 'name', 'category', 'price']) {
    if (![...mapping.values()].includes(key)) throw new Error(`Required column is missing: ${columns.find(c => c.key === key)?.header || key}`);
  }
  const result: PreviewResult = { rows: [], errors: [], skipped: [], total: 0 };
  const seen = new Set<string>();
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const raw: Record<string, string | number | boolean> = {};
    try {
      for (const [col, key] of mapping) raw[key] = scalar(row.getCell(col).value);
    } catch (e) {
      result.total++;
      if (result.total > MAX_IMPORT_ROWS) throw new Error(`Import limit is ${MAX_IMPORT_ROWS} populated rows.`);
      result.errors.push({ row: index, sku: text(raw.sku), message: e instanceof Error ? e.message : 'Invalid cell value.' });
      return;
    }
    if (Object.values(raw).every(v => text(v) === '')) return;
    result.total++;
    if (result.total > MAX_IMPORT_ROWS) throw new Error(`Import limit is ${MAX_IMPORT_ROWS} populated rows. Split the workbook.`);
    const sku = text(raw.sku).toUpperCase();
    const parsed = productRowSchema.safeParse({ sku, name: text(raw.name), brand: text(raw.brand) || 'Golden Leaf', category: text(raw.category), price: number(raw.price), initialStock: number(raw.initialStock, 0), lowStockThreshold: number(raw.lowStockThreshold, 5), isActive: active(raw.isActive), imageUrl: text(raw.imageUrl), tag: text(raw.tag), description: text(raw.description) });
    if (!parsed.success) {
      result.errors.push({ row: index, sku, message: parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ') });
    } else if (existing.has(sku) || seen.has(sku)) {
      result.skipped.push({ row: index, sku, message: existing.has(sku) ? 'SKU already exists; unchanged.' : 'Repeated SKU in this workbook.' });
    } else {
      seen.add(sku);
      result.rows.push({ row: index, product: parsed.data });
    }
  });
  if (result.total > MAX_IMPORT_ROWS) throw new Error(`Import limit is ${MAX_IMPORT_ROWS} populated rows.`);
  return result;
}
