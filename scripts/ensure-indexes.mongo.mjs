import fs from 'fs';
import path from 'path';
import dns from 'node:dns';
import { MongoClient } from 'mongodb';

// Process-only DNS override for reliable Atlas SRV resolution in environments where default DNS refuses SRV lookups.
dns.setServers(['8.8.8.8', '1.1.1.1']);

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

const uri = process.env.MONGODB_URI;
const dbName = (process.env.MONGODB_DB || 'golden_leaf').trim();
const REQUIRED_DB = 'golden_leaf_dev';

if (!uri) {
  console.error('MONGODB_URI is not configured.');
  process.exit(1);
}
if (dbName !== REQUIRED_DB) {
  console.error('Refusing to run: selected database is "' + dbName + '". This script targets only "' + REQUIRED_DB + '".');
  process.exit(1);
}

const REQUIRED_INDEXES = [
  { collection: 'products', key: { sku: 1 }, options: { unique: true, name: 'uniq_products_sku' } },
  { collection: 'products', key: { slug: 1 }, options: { unique: true, name: 'uniq_products_slug' } },
  { collection: 'products', key: { status: 1, categoryId: 1 }, options: { name: 'idx_products_status_categoryId' } },
  { collection: 'products', key: { name: 1 }, options: { name: 'idx_products_name' } },
  { collection: 'products', key: { isActive: 1 }, options: { name: 'idx_products_isActive' } },
  { collection: 'categories', key: { slug: 1 }, options: { unique: true, name: 'uniq_categories_slug' } },
  { collection: 'inventories', key: { productId: 1 }, options: { unique: true, name: 'uniq_inventories_productId' } },
  { collection: 'inventory_movements', key: { productId: 1, createdAt: -1 }, options: { name: 'idx_inventory_movements_productId_createdAt' } },
  { collection: 'users', key: { email: 1 }, options: { unique: true, name: 'uniq_users_email' } },
  { collection: 'users', key: { role: 1 }, options: { name: 'idx_users_role' } },
  // uploaded_images: no non-_id queries in current app; default _id index is sufficient.
];

const REQUIRED_COLLECTIONS = ['products', 'categories', 'inventories', 'inventory_movements', 'users', 'uploaded_images'];

function keyEq(a, b) {
  const ak = Object.keys(a || {});
  const bk = Object.keys(b || {});
  if (ak.length !== bk.length) return false;
  return ak.every((k, i) => bk[i] === k && a[k] === b[k]);
}

function normalizeOptions(options = {}) {
  const out = {};
  if (options.unique) out.unique = true;
  return out;
}

async function main() {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  const report = { dbName, existing: {}, created: [], conflicts: [], skipped: [], errors: [] };

  try {
    await client.connect();
    const db = client.db(dbName);

    const collections = [...new Set(REQUIRED_COLLECTIONS)];
    for (const name of collections) {
      const exists = await db.listCollections({ name }, { nameOnly: true }).toArray();
      if (exists.length === 0) {
        report.existing[name] = { collectionExists: false, indexes: [] };
        continue;
      }
      const indexes = await db.collection(name).indexes();
      report.existing[name] = {
        collectionExists: true,
        indexes: indexes.map((ix) => ({ name: ix.name, key: ix.key, unique: !!ix.unique })),
      };
    }

    for (const req of REQUIRED_INDEXES) {
      const colReport = report.existing[req.collection];
      const existingIndexes = colReport?.indexes || [];

      if (!colReport?.collectionExists) {
        report.skipped.push({ collection: req.collection, key: req.key, reason: 'collection does not exist; skipped (no collection/record creation)' });
        continue;
      }

      const sameKey = existingIndexes.find((ix) => keyEq(ix.key, req.key));
      if (sameKey) {
        const wanted = normalizeOptions(req.options);
        const got = normalizeOptions(sameKey);
        const compatible = JSON.stringify(wanted) === JSON.stringify(got);
        if (compatible) {
          report.skipped.push({ collection: req.collection, key: req.key, reason: 'existing compatible index found (' + sameKey.name + ')' });
        } else {
          report.conflicts.push({ collection: req.collection, key: req.key, wanted: { name: req.options.name, ...wanted }, existing: sameKey, reason: 'index exists with same key but incompatible options; not modified' });
        }
        continue;
      }

      const nameTaken = existingIndexes.find((ix) => ix.name === req.options.name);
      if (nameTaken) {
        report.conflicts.push({ collection: req.collection, key: req.key, wanted: { name: req.options.name, ...normalizeOptions(req.options) }, existing: nameTaken, reason: 'index name already exists with different key; not modified' });
        continue;
      }

      try {
        const createdName = await db.collection(req.collection).createIndex(req.key, req.options);
        report.created.push({ collection: req.collection, key: req.key, name: createdName, unique: !!req.options.unique });
      } catch (err) {
        report.errors.push({
          collection: req.collection,
          key: req.key,
          name: req.options.name,
          errorName: err?.name || 'Error',
          errorCode: err?.code ?? null,
          codeName: err?.codeName ?? null,
          errorMessage: String(err?.message || err).replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[redacted-uri]'),
        });
      }
    }

    report.notes = report.notes || [];
    if (report.existing['uploaded_images']) report.notes.push('uploaded_images: no additional non-_id index required by current implementation (default _id index is sufficient).');
    console.log(JSON.stringify(report, null, 2));
    if (report.conflicts.length > 0 || report.errors.length > 0) process.exitCode = 2;
  } finally {
    await client.close().catch(() => {});
  }
}

main().catch((err) => {
  console.error(JSON.stringify({
    ok: false,
    errorName: err?.name || 'Error',
    errorCode: err?.code ?? null,
    codeName: err?.codeName ?? null,
    errorMessage: String(err?.message || err).replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[redacted-uri]'),
  }, null, 2));
  process.exit(1);
});
