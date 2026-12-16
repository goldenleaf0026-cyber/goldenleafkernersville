import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import fs from 'fs';
import path from 'path';
import { put } from '@vercel/blob';

const APPLY = process.argv.includes('--apply');
const MANIFEST = path.join(process.cwd(), 'assets', 'blob-upload-manifest.json');

if (fs.existsSync(path.join(process.cwd(), '.env'))) {
  try { process.loadEnvFile(path.join(process.cwd(), '.env')); } catch { /* ignore */ }
}
if (fs.existsSync(path.join(process.cwd(), '.env.local'))) {
  try { process.loadEnvFile(path.join(process.cwd(), '.env.local')); } catch { /* ignore */ }
}

const PRODUCT_DIR = path.join(process.cwd(), 'public', 'images', 'products');
const GALLERY_DIR = path.join(process.cwd(), 'assets', 'optimized-drive-photos');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };

const jobs = [];
for (const f of fs.readdirSync(PRODUCT_DIR).sort()) {
  const ext = path.extname(f).toLowerCase();
  if (!MIME[ext]) continue;
  jobs.push({ local: 'public/images/products/' + f, pathname: `products/${f}`, contentType: MIME[ext] });
}
for (const f of fs.readdirSync(GALLERY_DIR).sort()) {
  if (!f.endsWith('.webp')) continue;
  jobs.push({ local: 'assets/optimized-drive-photos/' + f, pathname: `store-gallery/${f}`, contentType: 'image/webp' });
}

console.log(`=== Blob upload: ${APPLY ? 'APPLY' : 'DRY-RUN'} ===`);
for (const j of jobs) console.log(` ${j.local}  ->  ${j.pathname}`);
console.log(`total: ${jobs.length} files (${jobs.filter(j => j.pathname.startsWith('products/')).length} products, ${jobs.filter(j => j.pathname.startsWith('store-gallery/')).length} gallery)`);

if (!APPLY) {
  console.log('DRY-RUN complete. Re-run with --apply to upload.');
  process.exit(0);
}

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  console.error('BLOB_READ_WRITE_TOKEN missing from environment; set it in .env first.');
  process.exit(1);
}

const manifest = {};
for (const j of jobs) {
  const body = fs.readFileSync(path.join(process.cwd(), j.local));
  const blob = await put(j.pathname, body, {
    access: 'public',
    contentType: j.contentType,
    addRandomSuffix: false,
    allowOverwrite: true,
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });
  manifest[j.local] = { pathname: blob.pathname, url: blob.url };
  console.log(`uploaded ${j.pathname}`);
}
fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2), 'utf8');
console.log(`manifest written to ${MANIFEST}`);
