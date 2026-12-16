import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

function getArg(name) {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return undefined;
}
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
const dbName = process.env.MONGODB_DB || 'golden_leaf';
const file = path.resolve(getArg('file') || path.join(process.cwd(), 'data', 'goldenleaf_store.json'));
if (!uri) { console.error('MONGODB_URI is not configured.'); process.exit(1); }
if (!fs.existsSync(file)) { console.error(`JSON file not found: ${file}`); process.exit(1); }

const store = JSON.parse(fs.readFileSync(file, 'utf8'));
const products = Array.isArray(store.products) ? store.products : [];
const users = Array.isArray(store.users) ? store.users : [];
const client = new MongoClient(uri);
const stats = { categories: { inserted: 0, skipped: 0, failed: 0 }, products: { inserted: 0, skipped: 0, failed: 0 }, inventory: { inserted: 0, skipped: 0, failed: 0 }, users: { inserted: 0, skipped: 0, failed: 0 } };

try {
  await client.connect();
  const db = client.db(dbName);
  const categories = db.collection('categories');
  const prods = db.collection('products');
  const inv = db.collection('inventories');
  const usersCol = db.collection('users');
  await categories.createIndex({ slug: 1 }, { unique: true });
  await prods.createIndex({ sku: 1 }, { unique: true });
  await prods.createIndex({ slug: 1 }, { unique: true });
  await inv.createIndex({ productId: 1 }, { unique: true });
  await usersCol.createIndex({ email: 1 }, { unique: true });

  for (const p of products) {
    const catSlug = String(p.category || 'Uncategorized').toLowerCase().replace(/\s+/g, '-');
    let category = await categories.findOne({ slug: catSlug });
    if (!category) {
      try {
        const doc = { _id: `cat_${catSlug}`, name: p.category || 'Uncategorized', slug: catSlug, parentId: null, createdAt: new Date() };
        await categories.insertOne(doc); category = doc; stats.categories.inserted++;
      } catch (e) { if (e?.code === 11000) { category = await categories.findOne({ slug: catSlug }); stats.categories.skipped++; } else { stats.categories.failed++; console.error('category failed', catSlug, e.message); } }
    } else { stats.categories.skipped++; }

    const sku = String(p.sku || p.id || '').toUpperCase();
    const existing = await prods.findOne({ $or: [{ sku }, { _id: p.id }] });
    if (existing) { stats.products.skipped++; }
    else {
      try {
        await prods.insertOne({
          _id: p.id, sku, slug: p.slug || String(p.id).toLowerCase(), name: p.name, brand: p.brand || 'Golden Leaf', description: p.description || '',
          priceCents: p.priceCents ?? Math.round(Number(p.price) * 100), salePriceCents: p.salePriceCents ?? null, status: p.isActive === false ? 'DRAFT' : 'ACTIVE',
          categoryId: category?._id || null, imageUrl: p.imageUrl || null, tag: p.tag || null, legacyImage: p.image || null, isActive: p.isActive !== false,
          verified: !!p.verified, sourceUrl: p.sourceUrl || null, priceChecked: p.priceChecked || null, priceNote: p.priceNote || null, specifications: p.specifications,
          createdAt: p.createdAt ? new Date(p.createdAt) : new Date(), updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
        });
        stats.products.inserted++;
      } catch (e) { if (e?.code === 11000) stats.products.skipped++; else { stats.products.failed++; console.error('product failed', sku, e.message); } }
    }

    const invExisting = await inv.findOne({ productId: p.id });
    if (invExisting) stats.inventory.skipped++; else {
      try { await inv.insertOne({ _id: `inv_${p.id}`, productId: p.id, quantity: p.stockQuantity ?? 0, reserved: 0, lowStockThreshold: p.lowStockThreshold ?? 5, updatedAt: new Date() }); stats.inventory.inserted++; }
      catch (e) { if (e?.code === 11000) stats.inventory.skipped++; else { stats.inventory.failed++; console.error('inventory failed', p.id, e.message); } }
    }
  }

  for (const u of users) {
    const email = String(u.email || '').toLowerCase().trim();
    if (!email) continue;
    const existing = await usersCol.findOne({ email });
    if (existing) { stats.users.skipped++; continue; }
    try {
      await usersCol.insertOne({ _id: u.id || `usr_${Date.now()}`, email, passwordHash: u.passwordHash, name: u.name || null, role: u.role || 'ADMIN', isActive: u.isActive !== false, createdAt: u.createdAt ? new Date(u.createdAt) : new Date(), updatedAt: u.updatedAt ? new Date(u.updatedAt) : new Date() });
      stats.users.inserted++;
    } catch (e) { if (e?.code === 11000) stats.users.skipped++; else { stats.users.failed++; console.error('user failed', email, e.message); } }
  }

  console.log('Mongo import complete (no deletions performed).');
  console.log(JSON.stringify(stats, null, 2));
} finally {
  await client.close().catch(() => {});
}
