import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const APPLY = process.argv.includes('--apply');
const JSON_PATH = path.join(process.cwd(), 'data', 'goldenleaf_store.json');
const EXCLUDED_SKUS = new Set(['GL-9776']);
const prisma = new PrismaClient();

const log = (...a) => console.log(...a);
const problem = [];
const note = [];

function slugify(s) {
  return String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function validPriceCents(p) {
  const c = Number(p.priceCents);
  if (!Number.isFinite(c) || c < 0 || !Number.isInteger(c)) return null;
  const fromPrice = Math.round(Number(p.price) * 100);
  if (Number.isFinite(fromPrice) && Math.abs(fromPrice - c) > 1) {
    note.push(`price/priceCents mismatch on ${p.sku}: price=${p.price} -> ${fromPrice} vs priceCents=${c}; using priceCents`);
  }
  return c;
}

async function main() {
  const mode = APPLY ? 'APPLY (writes enabled)' : 'DRY-RUN (read-only, no writes)';
  log(`=== Golden Leaf JSON -> PostgreSQL import: ${mode} ===`);

  if (!fs.existsSync(JSON_PATH)) throw new Error(`Missing ${JSON_PATH}`);
  const store = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));

  const users = Array.isArray(store.users) ? store.users : [];
  const products = Array.isArray(store.products) ? store.products : [];
  const movements = Array.isArray(store.movements) ? store.movements : [];
  const images = Array.isArray(store.images) ? store.images : [];
  log(`JSON: users=${users.length} products=${products.length} movements=${movements.length} images=${images.length}`);

  // ---- validation ----
  const seenSkus = new Set();
  const seenSlugs = new Set();
  const surviving = [];
  for (const p of products) {
    if (EXCLUDED_SKUS.has(p.sku)) { note.push(`skip demo product ${p.sku} (${p.id})`); continue; }
    if (!p.sku || !p.name || !p.description) problem.push(`product ${p.id}: missing sku/name/description`);
    if (seenSkus.has(p.sku)) problem.push(`duplicate sku ${p.sku}`);
    seenSkus.add(p.sku);
    const slug = p.slug || slugify(p.sku);
    if (seenSlugs.has(slug)) problem.push(`duplicate slug ${slug}`);
    seenSlugs.add(slug);
    if (!p.category) problem.push(`product ${p.sku}: missing category`);
    if (validPriceCents(p) === null) problem.push(`product ${p.sku}: invalid priceCents (${p.priceCents})`);
    if (!Number.isInteger(p.stockQuantity) || p.stockQuantity < 0) problem.push(`product ${p.sku}: invalid stockQuantity`);
    if (p.imageUrl && !fs.existsSync(path.join(process.cwd(), 'public', p.imageUrl))) {
      note.push(`imageUrl missing on disk for ${p.sku}: ${p.imageUrl}`);
    }
    surviving.push(p);
  }

  const admin = users.find(u => u.role === 'ADMIN') || users[0];
  if (!admin) problem.push('no admin/user record found');
  else if (!/^\$2[aby]\$\d{2}\$.{53}$/.test(admin.passwordHash || '')) problem.push('admin passwordHash is not a bcrypt hash');

  const survivingIds = new Set(surviving.map(p => p.id));
  const prodBySku = new Map(surviving.map(p => [p.sku, p]));
  const orphanMovements = movements.filter(m => !survivingIds.has(m.productId));
  note.push(`movements: ${movements.length} total; ${orphanMovements.length} reference products absent from surviving set -> excluded`);
  const importMovements = surviving.map(p => ({
    deterministicId: `movimp_${String(p.sku).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    productId: p.id,
    delta: p.stockQuantity,
    newQuantity: p.stockQuantity,
    reason: 'Initial stock import',
    actorUserId: admin?.id ?? null,
    actorName: admin?.name ?? 'System',
    createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
  }));

  const categories = [...new Set(surviving.map(p => p.category))].map(name => ({ name, slug: slugify(name) }));

  // ---- DB state (read-only) ----
  const dbCounts = {};
  for (const t of ['User','Category','Product','Inventory','InventoryMovement','ProductImage','UploadedImage']) {
    try { dbCounts[t] = await prisma[t].count(); } catch { dbCounts[t] = 'table-missing'; }
  }
  log('DB rows before:', JSON.stringify(dbCounts));
  const dbAdmin = admin ? await prisma.user.findUnique({ where: { email: admin.email } }).catch(() => null) : null;
  if (dbAdmin && admin) log(`admin in DB: yes | bcrypt hash ${dbAdmin.passwordHash === admin.passwordHash ? 'MATCHES JSON exactly' : 'DIFFERS (will NOT be overwritten)'}`);
  else log('admin in DB: no (will be created)');

  // ---- plan ----
  log('\n--- PLAN ---');
  log(`users:               upsert 1 (${admin?.email}) — passwordHash preserved verbatim from JSON, never overwritten`);
  log(`categories:          upsert ${categories.length} (${categories.map(c => c.slug).join(', ')})`);
  log(`products:            upsert ${surviving.length} by SKU (excluded: ${[...EXCLUDED_SKUS].join(', ')})`);
  log(`inventory:           upsert ${surviving.length} by productId (quantity = JSON stockQuantity, threshold = JSON lowStockThreshold)`);
  log(`inventoryMovement:   upsert ${importMovements.length} deterministic 'Initial stock import' rows (id movimp_<sku>)`);
  log(`excluded movements:  ${orphanMovements.length} orphan/demo rows (IDs: ${orphanMovements.map(m => m.id).join(', ')})`);
  log(`images:              0 imported (base64 never stored in Postgres); Davidoff image deferred to Vercel Blob step`);
  log(`specifications:      JSON string "undefined" normalized to NULL`);
  if (note.length) { log('\n--- NOTES ---'); note.forEach(n => log(' -', n)); }
  if (problem.length) {
    log('\n--- VALIDATION ERRORS ---'); problem.forEach(e => log(' !', e));
    if (APPLY) { log('\nAborting before any write due to validation errors.'); process.exitCode = 1; return; }
  } else {
    log('\nvalidation: OK (no errors)');
  }

  if (!APPLY) {
    log('\nDRY-RUN complete. No changes were made. Re-run with --apply to execute the import.');
    return;
  }

  // ---- apply (transactional) ----
  log('\n--- APPLYING (transaction) ---');
  await prisma.$transaction(async (tx) => {
    await tx.user.upsert({
      where: { email: admin.email },
      update: { name: admin.name, role: admin.role, isActive: admin.isActive },
      create: { id: admin.id, email: admin.email, passwordHash: admin.passwordHash, name: admin.name, role: admin.role, isActive: admin.isActive, createdAt: new Date(admin.createdAt), updatedAt: new Date(admin.updatedAt) },
    });

    for (const c of categories) {
      await tx.category.upsert({ where: { slug: c.slug }, update: { name: c.name }, create: c });
    }
    const catBySlug = new Map((await tx.category.findMany()).map(c => [c.slug, c.id]));

    for (const p of surviving) {
      const spec = (typeof p.specifications === 'string' && p.specifications.trim() === 'undefined') ? undefined : p.specifications;
      const data = {
        sku: p.sku, slug: p.slug || slugify(p.sku), name: p.name, brand: p.brand ?? null,
        description: p.description ?? '', priceCents: validPriceCents(p) ?? 0,
        categoryId: catBySlug.get(slugify(p.category)) ?? null,
        imageUrl: p.imageUrl ?? null, legacyImage: p.image ?? null,
        tag: p.tag ?? null, verified: p.verified === true,
        sourceUrl: p.sourceUrl ?? null, priceChecked: p.priceChecked ?? null, priceNote: p.priceNote ?? null,
        isActive: p.isActive !== false,
        ...(spec !== undefined ? { specifications: spec } : {}),
        createdAt: p.createdAt ? new Date(p.createdAt) : new Date(),
        updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
      };
      await tx.product.upsert({ where: { sku: p.sku }, update: data, create: { id: p.id, ...data } });
    }

    for (const p of surviving) {
      const dbP = await tx.product.findUnique({ where: { sku: p.sku }, select: { id: true } });
      await tx.inventory.upsert({
        where: { productId: dbP.id },
        update: { quantity: p.stockQuantity, lowStockThreshold: p.lowStockThreshold ?? 5 },
        create: { productId: dbP.id, quantity: p.stockQuantity, lowStockThreshold: p.lowStockThreshold ?? 5 },
      });
    }

    for (const m of importMovements) {
      await tx.inventoryMovement.upsert({
        where: { id: m.deterministicId },
        update: { delta: m.delta, newQuantity: m.newQuantity, reason: m.reason, actorUserId: m.actorUserId, actorName: m.actorName },
        create: { id: m.deterministicId, productId: m.productId, actorUserId: m.actorUserId, actorName: m.actorName, delta: m.delta, newQuantity: m.newQuantity, reason: m.reason, createdAt: m.createdAt },
      });
    }
  }, { maxWait: 10000, timeout: 60000 });

  const after = {};
  for (const t of ['User','Category','Product','Inventory','InventoryMovement','ProductImage','UploadedImage']) {
    after[t] = await prisma[t].count();
  }
  const dbAdminAfter = await prisma.user.findUnique({ where: { email: admin.email } });
  log('DB rows after:', JSON.stringify(after));
  log(`admin passwordHash preserved: ${dbAdminAfter.passwordHash === admin.passwordHash ? 'YES (identical to JSON)' : 'NO — INVESTIGATE'}`);
  log('Import complete.');
}

main().catch(e => { console.error('FATAL:', e.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
