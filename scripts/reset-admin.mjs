import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadEnvConfig } = require('@next/env');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const cwd = process.cwd();

function fail(message) {
  console.error(`[Admin Reset] ${message}`);
  process.exit(1);
}

function readEnvValue(file, key) {
  if (!fs.existsSync(file)) return null;
  const content = fs.readFileSync(file, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || match[1] !== key) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  }
  return null;
}

function databaseIdentity(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}/${parsed.pathname.replace(/^\//, '')}`;
  } catch {
    return null;
  }
}

if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
  fail('This command is for local development only.');
}

loadEnvConfig(cwd, true);

if (process.env.NODE_ENV === 'production' || process.env.VERCEL) {
  fail('This command is for local development only.');
}

const username = (process.env.ADMIN_USERNAME || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
const name = (process.env.ADMIN_NAME || '').trim();
const currentEmail = (process.env.ADMIN_CURRENT_EMAIL || '').trim().toLowerCase();

if (!username) {
  fail('Set ADMIN_USERNAME (or ADMIN_EMAIL) to the new administrator username.');
}
if (!password) {
  fail('Set ADMIN_PASSWORD in your local environment or ignored .env.local file.');
}
if (password.length < 8) {
  fail('ADMIN_PASSWORD must be at least 8 characters long.');
}
if (!process.env.DATABASE_URL) {
  fail('DATABASE_URL is not configured.');
}

const activeDatabase = databaseIdentity(process.env.DATABASE_URL);
if (!activeDatabase) {
  fail('DATABASE_URL is not a valid PostgreSQL URL.');
}

for (const file of ['.env.production', '.env.production.local']) {
  const productionUrl = readEnvValue(path.join(cwd, file), 'DATABASE_URL');
  if (!productionUrl) continue;
  if (databaseIdentity(productionUrl) === activeDatabase) {
    fail(`Refusing to update the production database configured in ${file}.`);
  }
}

const prisma = new PrismaClient();

try {
  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    orderBy: { createdAt: 'asc' },
  });

  if (admins.length === 0) {
    fail('No existing administrator account was found. Use npm run init:admin for first-time setup.');
  }

  let target;
  if (currentEmail) {
    target = admins.find((admin) => admin.email.toLowerCase() === currentEmail);
    if (!target) {
      fail(`No administrator matches ADMIN_CURRENT_EMAIL (${currentEmail}).`);
    }
  } else if (admins.length === 1) {
    target = admins[0];
  } else {
    fail(
      'Multiple administrator accounts exist. Set ADMIN_CURRENT_EMAIL to identify the account to update.'
    );
  }

  const conflict = await prisma.user.findUnique({ where: { email: username } });
  if (conflict && conflict.id !== target.id) {
    fail(`The username ${username} is already assigned to another account.`);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.update({
    where: { id: target.id },
    data: {
      email: username,
      passwordHash,
      name: name || target.name,
      role: 'ADMIN',
      isActive: true,
    },
  });

  console.log(`[Admin Reset] Updated existing administrator ${target.email} -> ${username}`);

  const storeFile = path.join(cwd, 'data', 'goldenleaf_store.json');
  if (fs.existsSync(storeFile)) {
    try {
      const store = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
      if (Array.isArray(store.users)) {
        let index = store.users.findIndex(
          (user) => user.id === target.id || user.email?.toLowerCase() === target.email.toLowerCase()
        );
        if (index === -1) {
          const localAdmins = store.users.filter((user) => user.role === 'ADMIN');
          if (localAdmins.length === 1) index = store.users.indexOf(localAdmins[0]);
        }
        if (index !== -1) {
          const existing = store.users[index];
          store.users[index] = {
            ...existing,
            email: username,
            passwordHash,
            name: name || existing.name,
            role: 'ADMIN',
            isActive: true,
            updatedAt: new Date().toISOString(),
          };
          fs.writeFileSync(storeFile, JSON.stringify(store, null, 2), 'utf8');
          console.log('[Admin Reset] Synchronized the local development JSON fallback.');
        } else {
          console.warn('[Admin Reset] Local JSON fallback has no matching administrator; it was left unchanged.');
        }
      }
    } catch {
      console.warn('[Admin Reset] Local JSON fallback could not be updated.');
    }
  }
} catch (error) {
  console.error(`[Admin Reset] ${error.message || 'Administrator update failed.'}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
