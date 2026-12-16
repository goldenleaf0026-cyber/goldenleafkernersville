import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const email = process.argv[2] || process.env.INITIAL_ADMIN_EMAIL || 'admin@goldenleafnc.com';
const password = process.argv[3] || process.env.INITIAL_ADMIN_PASSWORD;

if (!password) {
  console.error('Error: an admin password is required. Pass it as the third argument or set INITIAL_ADMIN_PASSWORD.');
  console.log('Usage: node scripts/init-admin.mjs <email> <password> [name]');
  process.exit(1);
}
const name = process.argv[4] || 'Store Administrator';

if (password.length < 8) {
  console.error('Error: Password must be at least 8 characters long.');
  process.exit(1);
}

const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const storeFile = path.join(dataDir, 'goldenleaf_store.json');
let store = { users: [], products: [], movements: [], images: [] };

if (fs.existsSync(storeFile)) {
  try {
    store = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
    if (!Array.isArray(store.users)) store.users = [];
  } catch (e) {
    console.warn('Could not read existing store file; initializing new store.');
  }
}

const passwordHash = bcrypt.hashSync(password, 10);
const now = new Date().toISOString();
const existingIndex = store.users.findIndex((u) => u.email.toLowerCase() === email.toLowerCase());

const adminRecord = {
  id: existingIndex >= 0 ? store.users[existingIndex].id : `usr_${Date.now().toString(36)}`,
  email: email.toLowerCase(),
  passwordHash,
  name,
  role: 'ADMIN',
  isActive: true,
  createdAt: existingIndex >= 0 ? store.users[existingIndex].createdAt : now,
  updatedAt: now,
};

if (existingIndex >= 0) {
  store.users[existingIndex] = adminRecord;
  console.log(`[Admin Init] Updated existing admin user: ${email}`);
} else {
  store.users.push(adminRecord);
  console.log(`[Admin Init] Successfully created initial admin user: ${email}`);
}

fs.writeFileSync(storeFile, JSON.stringify(store, null, 2), 'utf8');
console.log('Admin user initialized and saved to local store.');
