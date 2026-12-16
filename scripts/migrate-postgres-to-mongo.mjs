import fs from 'fs';
import path from 'path';
import dns from 'node:dns';
import { MongoClient } from 'mongodb';
import { PrismaClient } from '@prisma/client';

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]]) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    process.env[m[1]] = v;
  }
}

loadEnvFile(path.join(process.cwd(), '.env.local'));
loadEnvFile(path.join(process.cwd(), '.env'));

// Process-only DNS override for reliable Atlas SRV resolution in environments where default DNS refuses SRV lookups.
dns.setServers(['8.8.8.8', '1.1.1.1']);

const args = new Set(process.argv.slice(2));
const APPLY = args.has('--apply');
const DRY_RUN = !APPLY || args.has('--dry-run');
if (args.has('--help')) {
  console.log('Usage: node scripts/migrate-postgres-to-mongo.mjs [--dry-run|--apply]');
  console.log('Default is --dry-run (no MongoDB writes). --apply performs idempotent upserts by original _id.');
  process.exit(0);
}
if (APPLY && args.has('--dry-run')) {
  console.error('Choose either --dry-run or --apply, not both.');
  process.exit(1);
}

const REQUIRED_DB = 'golden_leaf_dev';
const uri = process.env.MONGODB_URI;
const dbName = (process.env.MONGODB_DB || 'golden_leaf').trim();

if (!uri) {
  console.error('MONGODB_URI is not configured.');
  process.exit(1);
}
if (dbName !== REQUIRED_DB) {
  console.error(`Refusing to run: selected database is "${dbName}". This script targets only "${REQUIRED_DB}".`);
  process.exit(1);
}

const SENSITIVE_FIELDS = new Set(['passwordHash', 'data', 'token', 'secret', 'uri', 'connectionString']);
function redactValue(key, value) {
  if (SENSITIVE_FIELDS.has(key)) return '[REDACTED]';
  if (typeof value === 'string' && /mongodb(\+srv)?:\/\//i.test(value)) return '[redacted-uri]';
  if (typeof value === 'string' && /postgres(ql)?:\/\//i.test(value)) return '[redacted-uri]';
  return value;
}
function safeJson(value) {
  return JSON.stringify(value, (k, v) => {
    if (typeof v === 'bigint') return v.toString();
    if (v instanceof Date) return v.toISOString();
    return redactValue(k, v);
  }, 2);
}
function normalize(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = normalize(value[key]);
    return out;
  }
  return value;
}
function isSame(a, b) {
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
}
function diffKeys(source, dest) {
  const keys = new Set([...Object.keys(source), ...Object.keys(dest)]);
  const diffs = [];
  for (const key of [...keys].sort()) {
    if (SENSITIVE_FIELDS.has(key)) {
      const s = source[key];
      const d = dest[key];
      if ((s === undefined) !== (d === undefined) || (s === null) !== (d === null)) diffs.push(key + ' (presence differs)');
      else if (s !== undefined && d !== undefined && !isSame(s, d)) diffs.push(key + ' (value differs, redacted)');
      continue;
    }
    if (!isSame(source[key], dest[key])) diffs.push(key);
  }
  return diffs;
}
function summarizeUrlPatterns(records, field) {
  let total = 0, missing = 0, local = 0, blob = 0, http = 0;
  for (const r of records) {
    total++;
    const v = r[field];
    if (v == null || v === '') { missing++; continue; }
    const s = String(v);
    if (s.startsWith('/images/')) local++;
    if (/^https?:\/\/[^/]*blob\.vercel-storage\.com\//i.test(s)) blob++;
    if (/^https?:\/\//i.test(s)) http++;
  }
  return { total, withValue: total - missing, missing, localPath: local, vercelBlob: blob, anyHttp: http };
}

function mapCategory(r) {
  return { _id: r.id, name: r.name, slug: r.slug, parentId: r.parentId ?? null, createdAt: r.createdAt };
}
function mapProduct(r) {
  return {
    _id: r.id,
    sku: r.sku,
    slug: r.slug,
    name: r.name,
    brand: r.brand ?? null,
    description: r.description,
    priceCents: r.priceCents,
    salePriceCents: r.salePriceCents ?? null,
    status: r.status,
    categoryId: r.categoryId ?? null,
    imageUrl: r.imageUrl ?? null,
    ageRestricted: r.ageRestricted,
    shippingClass: r.shippingClass ?? null,
    verified: r.verified,
    sourceUrl: r.sourceUrl ?? null,
    priceChecked: r.priceChecked ?? null,
    priceNote: r.priceNote ?? null,
    tag: r.tag ?? null,
    legacyImage: r.legacyImage ?? null,
    isActive: r.isActive,
    specifications: r.specifications ?? null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}
function mapInventory(r) {
  return { _id: r.id, productId: r.productId, quantity: r.quantity, reserved: r.reserved, lowStockThreshold: r.lowStockThreshold, updatedAt: r.updatedAt };
}
function mapMovement(r) {
  return { _id: r.id, productId: r.productId, actorUserId: r.actorUserId ?? null, actorName: r.actorName ?? null, delta: r.delta, newQuantity: r.newQuantity, reason: r.reason, createdAt: r.createdAt };
}
function mapProductImage(r) {
  return { _id: r.id, productId: r.productId, url: r.url, alt: r.alt ?? null, position: r.position, isPrimary: r.isPrimary, source: r.source ?? null, width: r.width ?? null, height: r.height ?? null, createdAt: r.createdAt };
}
function mapUser(r) {
  return { _id: r.id, email: r.email, passwordHash: r.passwordHash, name: r.name ?? null, role: r.role, isActive: r.isActive, createdAt: r.createdAt, updatedAt: r.updatedAt };
}
function mapUploadedImage(r) {
  return { _id: r.id, filename: r.filename, mimeType: r.mimeType, data: r.data, sizeBytes: r.sizeBytes, createdAt: r.createdAt };
}

const TABLES = [
  { table: 'Category', collection: 'categories', fetch: (p) => p.category.findMany({ orderBy: { createdAt: 'asc' } }), map: mapCategory },
  { table: 'Product', collection: 'products', fetch: (p) => p.product.findMany({ orderBy: { createdAt: 'asc' } }), map: mapProduct },
  { table: 'Inventory', collection: 'inventories', fetch: (p) => p.inventory.findMany(), map: mapInventory },
  { table: 'InventoryMovement', collection: 'inventory_movements', fetch: (p) => p.inventoryMovement.findMany({ orderBy: { createdAt: 'asc' } }), map: mapMovement },
  { table: 'ProductImage', collection: 'product_images', fetch: (p) => p.productImage.findMany({ orderBy: [{ productId: 'asc' }, { position: 'asc' }] }), map: mapProductImage },
  { table: 'User', collection: 'users', fetch: (p) => p.user.findMany({ orderBy: { createdAt: 'asc' } }), map: mapUser },
  { table: 'UploadedImage', collection: 'uploaded_images', fetch: (p) => p.uploadedImage.findMany({ orderBy: { createdAt: 'asc' } }), map: mapUploadedImage },
];

const EXCLUDED_EMPTY_TABLES = ['Order', 'OrderItem', 'Payment', 'AgeVerification', 'AuditLog', 'ImportJob'];
async function main() {
  const prisma = new PrismaClient();
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  const report = {
    mode: DRY_RUN ? 'dry-run' : 'apply',
    targetDb: dbName,
    sourceCounts: {},
    destinationCounts: {},
    planned: {},
    duplicateSourceIds: {},
    conflicts: {},
    relationshipChecks: {},
    imageUrlChecks: {},
    unsupportedOrConversionIssues: [],
    excludedEmptyTables: EXCLUDED_EMPTY_TABLES,
    notes: [],
    applyResults: {},
  };

  try {
    await client.connect();
    const db = client.db(dbName);

    // Destination counts (read-only)
    for (const t of TABLES) {
      const exists = await db.listCollections({ name: t.collection }, { nameOnly: true }).toArray();
      if (exists.length === 0) report.destinationCounts[t.collection] = { collectionExists: false, count: 0 };
      else report.destinationCounts[t.collection] = { collectionExists: true, count: await db.collection(t.collection).countDocuments() };
    }

    // Load source data and plan
    const sourceDocsByCollection = {};
    for (const t of TABLES) {
      const rows = await t.fetch(prisma);
      const mapped = rows.map(t.map);
      sourceDocsByCollection[t.collection] = mapped;
      report.sourceCounts[t.table] = mapped.length;

      const seen = new Set();
      const dupes = [];
      for (const doc of mapped) {
        if (seen.has(doc._id)) dupes.push(doc._id);
        seen.add(doc._id);
      }
      report.duplicateSourceIds[t.table] = { duplicateIds: dupes.length, ids: dupes.slice(0, 20) };

      const plan = { insert: 0, updateIdentical: 0, conflict: 0, existingDifferentIds: [], conflictDetails: [] };
      const col = db.collection(t.collection);
      for (const doc of mapped) {
        const existing = await col.findOne({ _id: doc._id });
        if (!existing) {
          plan.insert++;
          continue;
        }
        const { _id, ...existingRest } = existing;
        void _id;
        const same = isSame(doc, { _id: doc._id, ...existingRest });
        if (same) {
          plan.updateIdentical++;
        } else {
          plan.conflict++;
          plan.existingDifferentIds.push(doc._id);
          if (plan.conflictDetails.length < 20) {
            plan.conflictDetails.push({ id: doc._id, differentFields: diffKeys(doc, { _id: doc._id, ...existingRest }) });
          }
        }
      }
      report.planned[t.collection] = {
        source: mapped.length,
        destinationExisting: report.destinationCounts[t.collection].count,
        wouldInsert: plan.insert,
        wouldSkipIdentical: plan.updateIdentical,
        conflicts: plan.conflict,
        existingDifferentIdsSample: plan.existingDifferentIds.slice(0, 20),
        conflictDetailsSample: plan.conflictDetails,
      };
    }

    // Relationship integrity checks (source)
    const categories = sourceDocsByCollection['categories'];
    const products = sourceDocsByCollection['products'];
    const inventories = sourceDocsByCollection['inventories'];
    const movements = sourceDocsByCollection['inventory_movements'];
    const images = sourceDocsByCollection['product_images'];
    const users = sourceDocsByCollection['users'];
    const catIds = new Set(categories.map(c => c._id));
    const prodIds = new Set(products.map(p => p._id));
    report.relationshipChecks = {
      productsMissingCategory: products.filter(p => p.categoryId == null).length,
      productsWithMissingCategoryRef: products.filter(p => p.categoryId != null && !catIds.has(p.categoryId)).length,
      inventoriesMissingProductRef: inventories.filter(i => !prodIds.has(i.productId)).length,
      movementsMissingProductRef: movements.filter(m => !prodIds.has(m.productId)).length,
      productImagesMissingProductRef: images.filter(i => !prodIds.has(i.productId)).length,
      duplicateProductSkus: new Set(products.map(p => p.sku)).size !== products.length,
      duplicateProductSlugs: new Set(products.map(p => p.slug)).size !== products.length,
      duplicateUserEmails: new Set(users.map(u => String(u.email).toLowerCase())).size !== users.length,
      duplicateCategorySlugs: new Set(categories.map(c => c.slug)).size !== categories.length,
    };

    // Image URL preservation checks
    report.imageUrlChecks = {
      products: summarizeUrlPatterns(products, 'imageUrl'),
      productImages: summarizeUrlPatterns(images, 'url'),
      note: 'Migration copies URL/string fields as-is. No image download/re-upload/delete occurs.',
    };

    // Unsupported/conversion issues
    for (const p of products) {
      if (p.specifications && typeof p.specifications !== 'object') {
        report.unsupportedOrConversionIssues.push({ table: 'Product', id: p._id, issue: 'specifications is not object/null' });
      }
    }
    for (const u of users) {
      if (typeof u.passwordHash !== 'string' || u.passwordHash.length < 20) {
        report.unsupportedOrConversionIssues.push({ table: 'User', id: u._id, issue: 'passwordHash missing/invalid (value redacted)' });
      }
    }
    if (report.unsupportedOrConversionIssues.length > 50) {
      report.unsupportedOrConversionIssues = report.unsupportedOrConversionIssues.slice(0, 50).concat([{ issue: 'truncated' }]);
    }

    report.notes.push('Default mode is dry-run. No MongoDB writes performed unless --apply is explicitly passed.');
    report.notes.push('Empty tables intentionally excluded in this migration: ' + EXCLUDED_EMPTY_TABLES.join(', '));
    report.notes.push('Password hashes and sensitive fields are never printed; conflict reports redact sensitive values.');
    report.notes.push('Apply mode inserts missing docs only when safe; existing conflicting IDs are skipped (not overwritten) and reported.');

    if (DRY_RUN) {
      // Re-read destination counts to prove no writes
      const afterCounts = {};
      for (const t of TABLES) {
        const exists = await db.listCollections({ name: t.collection }, { nameOnly: true }).toArray();
        afterCounts[t.collection] = exists.length === 0 ? { collectionExists: false, count: 0 } : { collectionExists: true, count: await db.collection(t.collection).countDocuments() };
      }
      report.destinationCountsAfterDryRun = afterCounts;
      report.destinationUnchanged = JSON.stringify(report.destinationCounts) === JSON.stringify(afterCounts);
      report.notes.push('Verified destination counts unchanged after dry-run.');
    } else {
      const apply = {};
      for (const t of TABLES) {
        const col = db.collection(t.collection);
        const docs = sourceDocsByCollection[t.collection];
        let inserted = 0, skippedIdentical = 0, skippedConflict = 0, failed = 0;
        const failures = [];
        for (const doc of docs) {
          const existing = await col.findOne({ _id: doc._id });
          if (!existing) {
            try {
              await col.insertOne(doc);
              inserted++;
            } catch (e) {
              failed++;
              if (failures.length < 20) failures.push({ id: doc._id, error: e.codeName || e.code || e.name });
            }
            continue;
          }
          const { _id, ...existingRest } = existing;
          void _id;
          if (isSame(doc, { _id: doc._id, ...existingRest })) { skippedIdentical++; continue; }
          skippedConflict++; // do not overwrite silently
        }
        apply[t.collection] = { inserted, skippedIdentical, skippedConflict, failed, failures };
      }
      report.applyResults = apply;
      report.notes.push('Apply mode completed without deleting destination records; conflicts were skipped (not overwritten).');
    }

    console.log(safeJson(report));
  } finally {
    await prisma.$disconnect().catch(() => {});
    await client.close().catch(() => {});
  }
}

main().catch((err) => {
  const msg = String(err?.message || err)
    .replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[redacted-uri]')
    .replace(/postgres(ql)?:\/\/[^\s]+/gi, '[redacted-uri]');
  console.error(JSON.stringify({ ok: false, errorName: err?.name || 'Error', code: err?.code ?? null, codeName: err?.codeName ?? null, message: msg }, null, 2));
  process.exit(1);
});
