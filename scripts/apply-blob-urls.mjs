import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import fs from 'fs';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const APPLY = process.argv.includes('--apply');
const MANIFEST = path.join(process.cwd(), 'assets', 'blob-upload-manifest.json');
const prisma = new PrismaClient();

if (fs.existsSync(path.join(process.cwd(), '.env'))) {
  try { process.loadEnvFile(path.join(process.cwd(), '.env')); } catch { /* ignore */ }
}
if (fs.existsSync(path.join(process.cwd(), '.env.local'))) {
  try { process.loadEnvFile(path.join(process.cwd(), '.env.local')); } catch { /* ignore */ }
}

if (!fs.existsSync(MANIFEST)) {
  console.error('Manifest missing: run scripts/upload-blob-assets.mjs --apply first.');
  process.exit(1);
}
const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));

const products = await prisma.product.findMany({ select: { id: true, sku: true, imageUrl: true } });
const changes = [];
for (const p of products) {
  if (!p.imageUrl) continue;
  const localKey = 'public' + p.imageUrl; // imageUrl starts with /images/...
  const entry = manifest[localKey];
  if (!entry) { console.log(`! no blob url for ${p.sku} (${p.imageUrl})`); continue; }
  changes.push({ id: p.id, sku: p.sku, from: p.imageUrl, to: entry.url });
}
console.log(`=== Apply blob URLs: ${APPLY ? 'APPLY' : 'DRY-RUN'} ===`);
for (const c of changes) console.log(` ${c.sku}: ${c.from} -> ${c.to}`);
console.log(`products to update: ${changes.length}; ProductImage rows to upsert: ${changes.length}`);

if (!APPLY) {
  console.log('DRY-RUN complete. Re-run with --apply to update the database.');
  await prisma.$disconnect();
  process.exit(0);
}

await prisma.$transaction(async (tx) => {
  for (const c of changes) {
    await tx.product.update({ where: { id: c.id }, data: { imageUrl: c.to } });
    await tx.productImage.upsert({
      where: { id: `pimg_${c.sku.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_primary` },
      update: { url: c.to, position: 0, isPrimary: true, source: 'blob-import' },
      create: { id: `pimg_${c.sku.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_primary`, productId: c.id, url: c.to, position: 0, isPrimary: true, source: 'blob-import' },
    });
  }
}, { maxWait: 10000, timeout: 60000 });
console.log('DB updated.');
await prisma.$disconnect();
