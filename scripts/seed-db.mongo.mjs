import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import { MongoClient } from 'mongodb';
import fs from 'fs';
import path from 'path';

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
const file = path.resolve(process.argv[2] || path.join(process.cwd(), 'data', 'goldenleaf_store.json'));
if (!uri) { console.error('MONGODB_URI is not configured.'); process.exit(1); }
if (!fs.existsSync(file)) { console.error(`JSON file not found: ${file}`); process.exit(1); }

const store = JSON.parse(fs.readFileSync(file, 'utf8'));
const products = Array.isArray(store.products) ? store.products : [];
const client = new MongoClient(uri);
try {
  await client.connect();
  const db = client.db(dbName);
  const categories = db.collection('categories');
  const prods = db.collection('products');
  const inv = db.collection('inventories');
  await categories.createIndex({ slug: 1 }, { unique: true });
  await prods.createIndex({ sku: 1 }, { unique: true });
  await prods.createIndex({ slug: 1 }, { unique: true });
  await inv.createIndex({ productId: 1 }, { unique: true });

  let inserted = 0, skipped = 0, failed = 0;
  for (const p of products) {
    const catSlug = String(p.category || 'Uncategorized').toLowerCase().replace(/\s+/g, '-');
    await categories.updateOne({ slug: catSlug }, { $setOnInsert: { _id: `cat_${catSlug}`, name: p.category || 'Uncategorized', slug: catSlug, parentId: null, createdAt: new Date() } }, { upsert: true });
    const category = await categories.findOne({ slug: catSlug });
    const sku = String(p.sku || p.id || '').toUpperCase();
    try {
      const existing = await prods.findOne({ $or: [{ sku }, { _id: p.id }] });
      if (existing) { skipped++; continue; }
      await prods.insertOne({
        _id: p.id, sku, slug: p.slug || String(p.id).toLowerCase(), name: p.name, brand: p.brand || 'Golden Leaf', description: p.description || '',
        priceCents: p.priceCents ?? Math.round(Number(p.price) * 100), salePriceCents: p.salePriceCents ?? null, status: p.isActive === false ? 'DRAFT' : 'ACTIVE',
        categoryId: category?._id || null, imageUrl: p.imageUrl || null, tag: p.tag || null, legacyImage: p.image || null, isActive: p.isActive !== false,
        verified: !!p.verified, sourceUrl: p.sourceUrl || null, priceChecked: p.priceChecked || null, priceNote: p.priceNote || null, specifications: p.specifications,
        createdAt: p.createdAt ? new Date(p.createdAt) : new Date(), updatedAt: p.updatedAt ? new Date(p.updatedAt) : new Date(),
      });
      await inv.updateOne({ productId: p.id }, { $setOnInsert: { _id: `inv_${p.id}`, productId: p.id, quantity: p.stockQuantity ?? 0, reserved: 0, lowStockThreshold: p.lowStockThreshold ?? 5, updatedAt: new Date() } }, { upsert: true });
      inserted++;
    } catch (e) {
      if (e?.code === 11000) skipped++; else { failed++; console.error('seed failed', sku, e.message); }
    }
  }
  console.log(`Mongo seed complete. inserted=${inserted} skipped=${skipped} failed=${failed}`);
} finally {
  await client.close().catch(() => {});
}
