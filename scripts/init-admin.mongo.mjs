import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';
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

const email = (process.argv[2] || process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.argv[3] || process.env.INITIAL_ADMIN_PASSWORD;
const name = process.argv[4] || 'Store Administrator';
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || 'golden_leaf';

if (!uri) { console.error('MONGODB_URI is not configured.'); process.exit(1); }
if (!email || !password) { console.error('Usage: node scripts/init-admin.mongo.mjs <email> <password> [name] (or set INITIAL_ADMIN_EMAIL/INITIAL_ADMIN_PASSWORD)'); process.exit(1); }
if (password.length < 8) { console.error('Password must be at least 8 characters long.'); process.exit(1); }

const client = new MongoClient(uri);
try {
  await client.connect();
  const db = client.db(dbName);
  const users = db.collection('users');
  await users.createIndex({ email: 1 }, { unique: true });
  const existing = await users.findOne({ email });
  if (existing) {
    console.log(`[Mongo Admin Init] Admin already exists (${email}); leaving account unchanged.`);
    process.exit(0);
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await users.insertOne({ _id: `usr_${Date.now().toString(36)}`, email, passwordHash, name, role: 'ADMIN', isActive: true, createdAt: new Date(), updatedAt: new Date() });
  console.log(`[Mongo Admin Init] Created admin user: ${email}`);
} finally {
  await client.close().catch(() => {});
}
