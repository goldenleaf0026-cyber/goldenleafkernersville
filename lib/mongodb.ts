import dns from 'node:dns';
import { MongoClient, type Db } from 'mongodb';

const DEFAULT_DB_NAME = 'golden_leaf';

declare global {
  // eslint-disable-next-line no-var
  var __goldenLeafMongoClientPromise: Promise<MongoClient> | undefined;
}

function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Set DATA_BACKEND=mongodb and provide MONGODB_URI to use the MongoDB backend.');
  }
  return uri;
}

export function getMongoDbName(): string {
  const name = process.env.MONGODB_DB?.trim();
  return name || DEFAULT_DB_NAME;
}

const DEFAULT_MONGODB_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

function getConfiguredMongoDnsServers(): string[] {
  return (process.env.MONGODB_DNS_SERVERS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function applyMongoDnsServers(servers: string[]) {
  if (servers.length > 0) {
    try { dns.setServers(servers); } catch { /* ignore invalid DNS server config */ }
  }
}

function isSrvDnsFailure(err: unknown): boolean {
  const e = err as any;
  const code = String(e?.code || '');
  const syscall = String(e?.syscall || '');
  const message = String(e?.message || '');
  return code === 'ECONNREFUSED' && (syscall === 'querySrv' || message.includes('querySrv'));
}

async function connectMongoWithDnsFallback(): Promise<MongoClient> {
  const uri = getMongoUri();
  const options = {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 5000,
  };

  const configured = getConfiguredMongoDnsServers();
  if (configured.length > 0) {
    applyMongoDnsServers(configured);
    const client = new MongoClient(uri, options);
    await client.connect();
    return client;
  }

  const initialClient = new MongoClient(uri, options);
  try {
    await initialClient.connect();
    return initialClient;
  } catch (err) {
    await initialClient.close().catch(() => undefined);
    if (!isSrvDnsFailure(err)) throw err;

    // Retry once with known-good public DNS for Atlas SRV lookups (process-only).
    applyMongoDnsServers(DEFAULT_MONGODB_DNS_SERVERS);
    const fallbackClient = new MongoClient(uri, options);
    try {
      await fallbackClient.connect();
      return fallbackClient;
    } catch (fallbackErr) {
      await fallbackClient.close().catch(() => undefined);
      throw fallbackErr;
    }
  }
}

export function getMongoClientPromise(): Promise<MongoClient> {
  if (!global.__goldenLeafMongoClientPromise) {
    global.__goldenLeafMongoClientPromise = connectMongoWithDnsFallback().catch((err) => {
      // Reset so a later request can retry after a transient failure.
      if (global.__goldenLeafMongoClientPromise) {
        global.__goldenLeafMongoClientPromise = undefined;
      }
      throw err;
    });
  }
  return global.__goldenLeafMongoClientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClientPromise();
  return client.db(getMongoDbName());
}

export function isMongoBackendSelected(): boolean {
  return (process.env.DATA_BACKEND || 'postgres').trim().toLowerCase() === 'mongodb';
}

export function assertMongoBackendConfig(): void {
  if (isMongoBackendSelected()) getMongoUri();
}
