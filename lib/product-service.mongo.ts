import { createHash, randomBytes, randomUUID } from 'crypto';
import type { Db, ClientSession, Document } from 'mongodb';
import { getMongoDb, getMongoClientPromise } from './mongodb';
import { products as initialProductsData, type Product as CatalogProduct } from './products';

export interface AdminProduct {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  price: number;
  priceCents: number;
  salePriceCents?: number | null;
  stockQuantity: number;
  lowStockThreshold: number;
  isActive: boolean;
  imageUrl?: string;
  image?: string;
  tag?: string;
  verified?: boolean;
  sourceUrl?: string;
  priceChecked?: string;
  priceNote?: string;
  specifications?: any;
  createdAt: string;
  updatedAt: string;
}

export type AvailabilityStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'INACTIVE';

export function getAvailabilityStatus(isActive: boolean, stockQuantity: number, lowStockThreshold: number = 5): AvailabilityStatus {
  if (!isActive) return 'INACTIVE';
  if (stockQuantity <= 0) return 'OUT_OF_STOCK';
  if (stockQuantity <= lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

export interface StockMovementRecord {
  id: string;
  productId: string;
  actorUserId?: string | null;
  actorName?: string | null;
  delta: number;
  newQuantity: number;
  reason: string;
  createdAt: string;
}

export interface UploadedImageData {
  id: string;
  filename: string;
  mimeType: string;
  data: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name?: string | null;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

type ProductDoc = {
  _id: string;
  sku: string;
  slug: string;
  name: string;
  brand?: string | null;
  description: string;
  priceCents: number;
  salePriceCents?: number | null;
  status?: string;
  categoryId?: string | null;
  imageUrl?: string | null;
  ageRestricted?: boolean;
  shippingClass?: string | null;
  verified?: boolean;
  sourceUrl?: string | null;
  priceChecked?: string | null;
  priceNote?: string | null;
  tag?: string | null;
  legacyImage?: string | null;
  isActive: boolean;
  specifications?: any;
  createdAt: Date;
  updatedAt: Date;
};
type CategoryDoc = { _id: string; name: string; slug: string; parentId?: string | null; createdAt: Date };
type InventoryDoc = { _id: string; productId: string; quantity: number; reserved: number; lowStockThreshold: number; updatedAt: Date };
type MovementDoc = { _id: string; productId: string; actorUserId?: string | null; actorName?: string | null; delta: number; newQuantity: number; reason: string; createdAt: Date };
type UserDoc = { _id: string; email: string; passwordHash: string; name?: string | null; role: string; isActive: boolean; createdAt: Date; updatedAt: Date };
type UploadedImageDoc = { _id: string; filename: string; mimeType: string; data: string; sizeBytes: number; createdAt: Date };
type CatalogueShareDoc = {
  _id: string;
  tokenHash: string;
  tokenSuffix: string;
  createdAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  createdBy: string;
  createdByName?: string | null;
};

export interface CatalogueShare {
  id: string;
  tokenSuffix: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  createdBy: string;
  createdByName?: string | null;
}

export interface SharedCatalogueProduct {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  imageUrl?: string;
  availability: AvailabilityStatus;
}

export type CatalogueShareLookup =
  | { valid: true; share: CatalogueShare }
  | { valid: false; reason: 'invalid' | 'revoked' | 'expired' };


const now = () => new Date();
const cuid = (p = 'id') => `${p}_${randomUUID().replace(/-/g, '').slice(0, 20)}`;
const isDup = (e: any) => e?.code === 11000;

let indexesEnsured = false;
async function colls(db: Db) {
  const c = {
    products: db.collection<ProductDoc>('products'),
    categories: db.collection<CategoryDoc>('categories'),
    inventory: db.collection<InventoryDoc>('inventories'),
    movements: db.collection<MovementDoc>('inventory_movements'),
    users: db.collection<UserDoc>('users'),
    images: db.collection<UploadedImageDoc>('uploaded_images'),
    catalogueShares: db.collection<CatalogueShareDoc>('catalogue_shares'),
  };
  if (!indexesEnsured) {
    await Promise.all([
      c.products.createIndex({ sku: 1 }, { unique: true }),
      c.products.createIndex({ slug: 1 }, { unique: true }),
      c.products.createIndex({ status: 1, categoryId: 1 }),
      c.products.createIndex({ name: 1 }),
      c.products.createIndex({ isActive: 1 }),
      c.categories.createIndex({ slug: 1 }, { unique: true }),
      c.inventory.createIndex({ productId: 1 }, { unique: true }),
      c.movements.createIndex({ productId: 1, createdAt: -1 }),
      c.users.createIndex({ email: 1 }, { unique: true }),
      c.users.createIndex({ role: 1 }),
      c.catalogueShares.createIndex({ tokenHash: 1 }, { unique: true }),
      c.catalogueShares.createIndex({ expiresAt: 1 }),
    ]).catch(() => undefined); // best-effort on cold start; duplicates still enforced by DB if exists
    indexesEnsured = true;
  }
  return c;
}

function mapAdminProduct(p: ProductDoc, inv?: InventoryDoc | null, categoryName?: string | null): AdminProduct {
  return {
    id: p._id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    brand: p.brand || 'Golden Leaf',
    category: categoryName || 'Uncategorized',
    description: p.description,
    price: p.priceCents / 100,
    priceCents: p.priceCents,
    salePriceCents: p.salePriceCents ?? undefined,
    stockQuantity: inv?.quantity ?? 0,
    lowStockThreshold: inv?.lowStockThreshold ?? 5,
    isActive: p.isActive,
    imageUrl: p.imageUrl || undefined,
    image: p.legacyImage || 'tobacco',
    tag: p.tag || undefined,
    verified: !!p.verified,
    sourceUrl: p.sourceUrl || undefined,
    priceChecked: p.priceChecked || undefined,
    priceNote: p.priceNote || undefined,
    specifications: p.specifications,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}
function mapMovement(m: MovementDoc): StockMovementRecord {
  return { id: m._id, productId: m.productId, actorUserId: m.actorUserId, actorName: m.actorName, delta: m.delta, newQuantity: m.newQuantity, reason: m.reason, createdAt: m.createdAt.toISOString() };
}
function mapUser(u: UserDoc): AdminUserRecord {
  return { id: u._id, email: u.email, passwordHash: u.passwordHash, name: u.name, role: u.role, isActive: u.isActive, createdAt: u.createdAt.toISOString(), updatedAt: u.updatedAt.toISOString() };
}
function mapCatalogueShare(s: CatalogueShareDoc): CatalogueShare {
  return {
    id: s._id,
    tokenSuffix: s.tokenSuffix,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    revokedAt: s.revokedAt ? s.revokedAt.toISOString() : null,
    createdBy: s.createdBy,
    createdByName: s.createdByName,
  };
}


async function getCategoryNameMap(db: Db, ids: (string | null | undefined)[]) {
  const c = await colls(db);
  const uniq = Array.from(new Set(ids.filter(Boolean) as string[]));
  if (uniq.length === 0) return new Map<string, string>();
  const cats = await c.categories.find({ _id: { $in: uniq } }).toArray();
  return new Map(cats.map((x) => [x._id, x.name]));
}
async function getInventoryMap(db: Db, productIds: string[]) {
  const c = await colls(db);
  if (productIds.length === 0) return new Map<string, InventoryDoc>();
  const inv = await c.inventory.find({ productId: { $in: productIds } }).toArray();
  return new Map(inv.map((x) => [x.productId, x]));
}
async function ensureCategory(db: Db, categoryName: string, session?: ClientSession) {
  const c = await colls(db);
  const clean = categoryName.trim();
  const slug = clean.toLowerCase().replace(/\s+/g, '-');
  const existing = await c.categories.findOne({ slug }, { session });
  if (existing) return existing;
  const doc: CategoryDoc = { _id: cuid('cat'), name: clean, slug, parentId: null, createdAt: now() };
  try {
    await c.categories.insertOne(doc, { session });
    return doc;
  } catch (e: any) {
    if (isDup(e)) {
      const again = await c.categories.findOne({ slug }, { session });
      if (again) return again;
    }
    throw e;
  }
}

export async function getAllStorefrontProducts(): Promise<CatalogProduct[]> {
  const db = await getMongoDb();
  const c = await colls(db);
  const products = await c.products.find({ isActive: true }).sort({ createdAt: -1, _id: -1 }).toArray();
  const [invMap, catMap] = await Promise.all([getInventoryMap(db, products.map(p => p._id)), getCategoryNameMap(db, products.map(p => p.categoryId))]);
  return products.map((p) => ({
    id: p._id,
    name: p.name,
    brand: p.brand || 'Golden Leaf',
    category: catMap.get(p.categoryId || '') || 'Tobacco',
    price: p.priceCents / 100,
    image: p.legacyImage || 'tobacco',
    imageUrl: p.imageUrl || undefined,
    tag: p.tag || undefined,
    description: p.description,
    stock: invMap.get(p._id)?.quantity ?? 0,
    verified: !!p.verified,
    sourceUrl: p.sourceUrl || undefined,
    priceChecked: p.priceChecked || undefined,
    priceNote: p.priceNote || undefined,
  }));
}

export async function getSharedCatalogueProducts(): Promise<SharedCatalogueProduct[]> {
  const db = await getMongoDb();
  const c = await colls(db);
  const products = await c.products.find({ isActive: true }).sort({ createdAt: -1, _id: -1 }).toArray();
  const [invMap, catMap] = await Promise.all([getInventoryMap(db, products.map(p => p._id)), getCategoryNameMap(db, products.map(p => p.categoryId))]);
  return products.map((p) => {
    const inv = invMap.get(p._id);
    return {
      id: p._id,
      sku: p.sku,
      name: p.name,
      brand: p.brand || 'Golden Leaf',
      category: catMap.get(p.categoryId || '') || 'Tobacco',
      price: p.priceCents / 100,
      imageUrl: p.imageUrl || undefined,
      availability: getAvailabilityStatus(p.isActive, inv?.quantity ?? 0, inv?.lowStockThreshold ?? 5),
    };
  });
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const db = await getMongoDb();
  const c = await colls(db);
  const products = await c.products.find({}).sort({ createdAt: -1 }).toArray();
  const [invMap, catMap] = await Promise.all([getInventoryMap(db, products.map(p => p._id)), getCategoryNameMap(db, products.map(p => p.categoryId))]);
  return products.map((p) => mapAdminProduct(p, invMap.get(p._id), catMap.get(p.categoryId || '')));
}

export async function getProductById(id: string): Promise<AdminProduct | null> {
  const db = await getMongoDb();
  const c = await colls(db);
  const p = await c.products.findOne({ $or: [{ _id: id }, { sku: id.toUpperCase() }] });
  if (!p) return null;
  const [inv, cat] = await Promise.all([
    c.inventory.findOne({ productId: p._id }),
    p.categoryId ? c.categories.findOne({ _id: p.categoryId }) : Promise.resolve(null),
  ]);
  return mapAdminProduct(p, inv, cat?.name);
}

export async function createProduct(
  data: { sku: string; name: string; brand?: string; category: string; description: string; price: number; initialStock: number; lowStockThreshold?: number; imageUrl?: string; tag?: string; isActive?: boolean; },
  actor?: { id?: string; name?: string }
): Promise<AdminProduct> {
  const cleanSku = data.sku.trim().toUpperCase();
  const cleanName = data.name.trim();
  const cleanCategory = data.category.trim();
  const price = Number(data.price);
  const initialStock = Math.max(0, Math.floor(Number(data.initialStock) || 0));
  const lowStockThreshold = Math.max(0, Math.floor(Number(data.lowStockThreshold ?? 5)));
  const isActive = data.isActive !== undefined ? Boolean(data.isActive) : true;
  if (!cleanSku || !cleanName || !cleanCategory) throw new Error('SKU, Name, and Category are required');
  if (isNaN(price) || price < 0) throw new Error('Price must be a non-negative number');

  const db = await getMongoDb();
  const c = await colls(db);
  const existing = await c.products.findOne({ $or: [{ sku: cleanSku }, { slug: cleanSku.toLowerCase() }] });
  if (existing) throw new Error(`A product with SKU "${cleanSku}" already exists`);
  const category = await ensureCategory(db, cleanCategory);
  const createdAt = now();
  const product: ProductDoc = {
    _id: cuid('gl'),
    sku: cleanSku,
    slug: cleanSku.toLowerCase(),
    name: cleanName,
    brand: data.brand?.trim() || 'Golden Leaf',
    description: data.description || '',
    priceCents: Math.round(price * 100),
    salePriceCents: null,
    status: 'ACTIVE',
    categoryId: category._id,
    imageUrl: data.imageUrl || null,
    tag: data.tag || null,
    isActive,
    verified: false,
    sourceUrl: null,
    priceChecked: null,
    priceNote: null,
    legacyImage: 'tobacco',
    specifications: undefined,
    createdAt,
    updatedAt: createdAt,
  };
  const inv: InventoryDoc = { _id: cuid('inv'), productId: product._id, quantity: initialStock, reserved: 0, lowStockThreshold, updatedAt: createdAt };
  const movement: MovementDoc = { _id: cuid('mov'), productId: product._id, actorUserId: actor?.id || null, actorName: actor?.name || 'Administrator', delta: initialStock, newQuantity: initialStock, reason: 'Initial stock on product creation', createdAt };

  const session = (await getMongoClientPromise()).startSession();
  try {
    try {
      await session.withTransaction(async () => {
        await c.products.insertOne(product, { session });
        await c.inventory.insertOne(inv, { session });
        await c.movements.insertOne(movement, { session });
      });
    } catch (e: any) {
      // fallback for standalone mongo without transactions
      if (String(e?.message || '').toLowerCase().includes('transaction') || e?.codeName === 'IllegalOperation') {
        await c.products.insertOne(product);
        await c.inventory.insertOne(inv);
        await c.movements.insertOne(movement);
      } else { throw e; }
    }
  } catch (e: any) {
    if (isDup(e)) throw new Error(`A product with SKU "${cleanSku}" already exists`);
    throw e;
  } finally {
    await session.endSession();
  }
  return mapAdminProduct(product, inv, category.name);
}

export async function updateProduct(
  id: string,
  data: { name?: string; brand?: string; category?: string; description?: string; price?: number; stockQuantity?: number; lowStockThreshold?: number; imageUrl?: string; tag?: string; isActive?: boolean; sku?: string; },
  actor?: { id?: string; name?: string }
): Promise<AdminProduct> {
  const db = await getMongoDb();
  const c = await colls(db);
  const existing = await c.products.findOne({ _id: id });
  if (!existing) throw new Error('Product not found');
  if (data.name !== undefined && !data.name.trim()) throw new Error('Product name is required');
  if (data.sku !== undefined && !data.sku.trim()) throw new Error('Product SKU is required');
  if (data.price !== undefined && (!Number.isFinite(Number(data.price)) || Number(data.price) < 0)) throw new Error('Price must be a valid non-negative number');
  if (data.stockQuantity !== undefined && (!Number.isInteger(Number(data.stockQuantity)) || Number(data.stockQuantity) < 0)) throw new Error('Stock quantity must be a non-negative whole number');
  if (data.lowStockThreshold !== undefined && (!Number.isInteger(Number(data.lowStockThreshold)) || Number(data.lowStockThreshold) < 0)) throw new Error('Low stock threshold must be a non-negative whole number');

  const existingInv = await c.inventory.findOne({ productId: id });
  const currentStock = existingInv?.quantity ?? 0;
  const nextStock = data.stockQuantity !== undefined ? Math.max(0, Math.floor(Number(data.stockQuantity))) : currentStock;
  const nextThreshold = data.lowStockThreshold !== undefined ? Math.max(0, Math.floor(Number(data.lowStockThreshold))) : (existingInv?.lowStockThreshold ?? 5);
  const stockDelta = data.stockQuantity !== undefined ? nextStock - currentStock : 0;

  let categoryId = existing.categoryId;
  let categoryName: string | null = null;
  if (data.category !== undefined) {
    const cat = await ensureCategory(db, data.category);
    categoryId = cat._id;
    categoryName = cat.name;
  } else if (existing.categoryId) {
    const cat = await c.categories.findOne({ _id: existing.categoryId });
    categoryName = cat?.name || null;
  }

  const update: Partial<ProductDoc> = { updatedAt: now() };
  if (data.name !== undefined) update.name = data.name.trim();
  if (data.brand !== undefined) update.brand = data.brand.trim();
  if (data.description !== undefined) update.description = data.description;
  if (data.price !== undefined) update.priceCents = Math.round(Number(data.price) * 100);
  if (data.imageUrl !== undefined) update.imageUrl = data.imageUrl.trim() || null;
  if (data.tag !== undefined) update.tag = data.tag.trim() || null;
  if (data.isActive !== undefined) update.isActive = Boolean(data.isActive);
  if (data.sku !== undefined) update.sku = data.sku.trim().toUpperCase(); // keep slug unchanged to match PostgreSQL behavior
  if (categoryId !== undefined) update.categoryId = categoryId;

  const session = (await getMongoClientPromise()).startSession();
  try {
    let result: { updated: ProductDoc; inv: InventoryDoc | null } | undefined;
    const run = async (s?: ClientSession) => {
      const res = await c.products.findOneAndUpdate({ _id: id }, { $set: update }, { returnDocument: 'after', session: s });
      const updated = res as ProductDoc | null;
      if (!updated) throw new Error('Product not found');
      let inv = existingInv;
      if (data.stockQuantity !== undefined || data.lowStockThreshold !== undefined) {
        const invUpdate: any = { updatedAt: now() };
        if (data.stockQuantity !== undefined) invUpdate.quantity = nextStock;
        if (data.lowStockThreshold !== undefined) invUpdate.lowStockThreshold = nextThreshold;
        await c.inventory.updateOne({ productId: id }, { $set: invUpdate, $setOnInsert: { _id: cuid('inv'), productId: id, reserved: 0, quantity: nextStock, lowStockThreshold: nextThreshold } }, { upsert: true, session: s });
        inv = await c.inventory.findOne({ productId: id }, { session: s });
      }
      if (stockDelta !== 0) {
        await c.movements.insertOne({ _id: cuid('mov'), productId: id, actorUserId: actor?.id || null, actorName: actor?.name || 'Administrator', delta: stockDelta, newQuantity: nextStock, reason: 'Stock adjusted via product edit', createdAt: now() }, { session: s });
      }
      return { updated, inv };
    };
    try {
      await session.withTransaction(async () => {
        result = await run(session);
      });
    } catch (e: any) {
      if (String(e?.message || '').toLowerCase().includes('transaction') || e?.codeName === 'IllegalOperation') {
        result = await run(undefined);
      } else {
        throw e;
      }
    }
    if (!result) throw new Error('Product not found');
    return mapAdminProduct(result.updated, result.inv, categoryName || undefined);
  } catch (e: any) {
    if (isDup(e)) throw new Error(`SKU "${(update as any).sku || data.sku}" is already used by another product`);
    throw e;
  } finally {
    await session.endSession();
  }
}

export async function updateStock(
  productId: string,
  options: { mode: 'set' | 'increase' | 'decrease'; amount: number; reason: string; },
  actor?: { id?: string; name?: string }
): Promise<{ product: AdminProduct; movement: StockMovementRecord }> {
  if (!Number.isInteger(Number(options.amount)) || Number(options.amount) < 0) throw new Error('Amount must be a non-negative whole integer');
  const amount = Math.floor(Number(options.amount));
  const db = await getMongoDb();
  const c = await colls(db);
  const product = await c.products.findOne({ _id: productId });
  if (!product) throw new Error('Product not found');
  const reason = options.reason?.trim() || 'Manual stock update';

  const session = (await getMongoClientPromise()).startSession();
  try {
    let result: { product: AdminProduct; movement: StockMovementRecord } | undefined;
    const run = async (s?: ClientSession) => {
      let newQty = 0;
      let delta = 0;

      if (options.mode === 'set') {
        const before = await c.inventory.findOneAndUpdate(
          { productId },
          { $set: { quantity: amount, updatedAt: now() }, $setOnInsert: { _id: cuid('inv'), productId, reserved: 0, lowStockThreshold: 5 } },
          { upsert: true, returnDocument: 'before', session: s }
        ) as InventoryDoc | null;
        const currentQty = before?.quantity ?? 0;
        newQty = amount;
        delta = newQty - currentQty;
      } else if (options.mode === 'increase') {
        const after = await c.inventory.findOneAndUpdate(
          { productId },
          { $inc: { quantity: amount }, $set: { updatedAt: now() }, $setOnInsert: { _id: cuid('inv'), productId, reserved: 0, lowStockThreshold: 5 } },
          { upsert: true, returnDocument: 'after', session: s }
        ) as InventoryDoc | null;
        newQty = after?.quantity ?? amount;
        delta = amount;
      } else if (options.mode === 'decrease') {
        const after = await c.inventory.findOneAndUpdate(
          { productId, quantity: { $gte: amount } },
          { $inc: { quantity: -amount }, $set: { updatedAt: now() } },
          { returnDocument: 'after', session: s }
        ) as InventoryDoc | null;
        if (!after) {
          const existingInv = await c.inventory.findOne({ productId }, { session: s });
          const currentQty = existingInv?.quantity ?? 0;
          if (currentQty - amount < 0) {
            throw new Error(`Cannot decrease stock below 0 (current: ${currentQty}, requested: -${amount})`);
          }
          throw new Error('Product not found');
        }
        newQty = after.quantity;
        delta = -amount;
      } else {
        throw new Error('Invalid stock adjustment mode');
      }

      const updatedProduct = await c.products.findOneAndUpdate({ _id: productId }, { $set: { updatedAt: now() } }, { returnDocument: 'after', session: s }) as ProductDoc | null;
      if (!updatedProduct) throw new Error('Product not found');
      const movement: MovementDoc = { _id: cuid('mov'), productId, actorUserId: actor?.id || null, actorName: actor?.name || 'Administrator', delta, newQuantity: newQty, reason, createdAt: now() };
      await c.movements.insertOne(movement, { session: s });
      const updatedInv = await c.inventory.findOne({ productId }, { session: s });
      const cat = updatedProduct.categoryId ? await c.categories.findOne({ _id: updatedProduct.categoryId }, { session: s }) : null;
      return { product: mapAdminProduct(updatedProduct, updatedInv, cat?.name), movement: mapMovement(movement) };
    };
    try {
      await session.withTransaction(async () => {
        result = await run(session);
      });
    } catch (e: any) {
      if (String(e?.message || '').toLowerCase().includes('transaction') || e?.codeName === 'IllegalOperation') {
        result = await run(undefined);
      } else {
        throw e;
      }
    }
    if (!result) throw new Error('Product not found');
    return result;
  } finally {
    await session.endSession();
  }
}

export async function deleteProduct(id: string, _actor?: { id?: string; name?: string }): Promise<{ success: boolean; message: string; archivedOnly?: boolean }> {
  const db = await getMongoDb();
  const c = await colls(db);
  const existing = await c.products.findOne({ _id: id });
  if (!existing) throw new Error('Product not found');
  // Preserve safety by archiving if product appears referenced in existing orders.
  const orderItems = db.collection('order_items');
  const ref = await orderItems.findOne({ productId: id }, { projection: { _id: 1 } }).catch(() => null);
  if (ref) {
    await c.products.updateOne({ _id: id }, { $set: { isActive: false, status: 'ARCHIVED', updatedAt: now() } });
    return { success: true, message: 'Product is referenced in existing orders, so it was safely deactivated/archived rather than permanently deleted.', archivedOnly: true };
  }

  const session = (await getMongoClientPromise()).startSession();
  try {
    const run = async (s?: ClientSession) => {
      await c.movements.deleteMany({ productId: id }, { session: s });
      await c.inventory.deleteMany({ productId: id }, { session: s });
      await c.products.deleteOne({ _id: id }, { session: s });
    };
    try {
      await session.withTransaction(async () => { await run(session); });
    } catch (e: any) {
      if (String(e?.message || '').toLowerCase().includes('transaction') || e?.codeName === 'IllegalOperation') {
        await run(undefined);
      } else {
        throw e;
      }
    }
  } finally {
    await session.endSession();
  }
  return { success: true, message: `Product "${existing.name}" was successfully deleted.` };
}

export async function getInventoryMovements(productId: string): Promise<StockMovementRecord[]> {
  const db = await getMongoDb();
  const c = await colls(db);
  const rows = await c.movements.find({ productId }).sort({ createdAt: -1 }).toArray();
  return rows.map(mapMovement);
}

export async function getDashboardStats() {
  const products = await getAdminProducts();
  const totalProducts = products.length;
  const availableProducts = products.filter((p) => p.isActive && p.stockQuantity > 0).length;
  const outOfStockProducts = products.filter((p) => p.isActive && p.stockQuantity === 0).length;
  const lowStockProducts = products.filter((p) => p.isActive && p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold).length;
  const totalUnits = products.reduce((acc, p) => acc + (p.stockQuantity || 0), 0);
  const inactiveProducts = products.filter((p) => !p.isActive).length;
  return { totalProducts, availableProducts, outOfStockProducts, lowStockProducts, totalUnits, inactiveProducts };
}

export async function saveUploadedImage(filename: string, mimeType: string, buffer: Buffer): Promise<{ id: string; url: string; filename: string }> {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
  if (!allowedMimeTypes.includes(mimeType.toLowerCase())) throw new Error(`Invalid file type (${mimeType}). Allowed: JPG, PNG, WEBP, AVIF, GIF`);
  const maxSizeBytes = 5 * 1024 * 1024;
  if (buffer.length > maxSizeBytes) throw new Error('Image file is too large. Maximum size is 5MB.');
  const db = await getMongoDb();
  const c = await colls(db);
  const doc: UploadedImageDoc = { _id: cuid('img'), filename, mimeType, data: buffer.toString('base64'), sizeBytes: buffer.length, createdAt: now() };
  await c.images.insertOne(doc);
  return { id: doc._id, url: `/api/images/${doc._id}`, filename: doc.filename };
}

export async function getUploadedImage(id: string): Promise<UploadedImageData | null> {
  const db = await getMongoDb();
  const c = await colls(db);
  const img = await c.images.findOne({ _id: id });
  if (!img) return null;
  return { id: img._id, filename: img.filename, mimeType: img.mimeType, data: img.data, sizeBytes: img.sizeBytes, createdAt: img.createdAt.toISOString() };
}

export async function getAdminCount(): Promise<number> {
  const db = await getMongoDb();
  const c = await colls(db);
  return c.users.countDocuments({ role: 'ADMIN' });
}

export async function findAdminByEmail(email: string): Promise<AdminUserRecord | null> {
  const cleanEmail = email.trim().toLowerCase();
  const db = await getMongoDb();
  const c = await colls(db);
  const user = await c.users.findOne({ email: cleanEmail });
  if (!user || user.role !== 'ADMIN') return null;
  return mapUser(user);
}

export async function createAdminUser(email: string, plainPassword: string, name?: string): Promise<AdminUserRecord> {
  const bcrypt = await import('bcryptjs');
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !plainPassword) throw new Error('Email and password are required');
  if (plainPassword.length < 8) throw new Error('Password must be at least 8 characters long');
  const db = await getMongoDb();
  const c = await colls(db);
  const existing = await c.users.findOne({ email: cleanEmail });
  if (existing) return mapUser(existing);
  const passwordHash = await bcrypt.hash(plainPassword, 10);
  const user: UserDoc = { _id: cuid('usr'), email: cleanEmail, passwordHash, name: name || 'Golden Leaf Admin', role: 'ADMIN', isActive: true, createdAt: now(), updatedAt: now() };
  try {
    await c.users.insertOne(user);
    return mapUser(user);
  } catch (e: any) {
    if (isDup(e)) {
      const raced = await c.users.findOne({ email: cleanEmail });
      if (raced) return mapUser(raced);
    }
    throw e;
  }
}

export async function ensureDefaultAdminExists(): Promise<void> {
  const email = process.env.INITIAL_ADMIN_EMAIL;
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 8) {
    console.warn('[Admin Init] INITIAL_ADMIN_PASSWORD is shorter than 8 characters; skipping bootstrap');
    return;
  }
  try {
    const count = await getAdminCount();
    if (count > 0) return;
    console.log(`[Admin Init] Creating initial administrator: ${email}`);
    await createAdminUser(email, password, 'Store Administrator');
  } catch (e) {
    console.warn('[Admin Init] Could not verify admin account; skipping bootstrap');
  }
}

const CATALOGUE_SHARE_TTL_DAYS = 30;
const hashShareToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createCatalogueShare(input: { createdBy: string; createdByName?: string | null }): Promise<{ share: CatalogueShare; token: string }> {
  const db = await getMongoDb();
  const c = await colls(db);
  const token = randomBytes(32).toString('base64url');
  const createdAt = now();
  const doc: CatalogueShareDoc = {
    _id: cuid('share'),
    tokenHash: hashShareToken(token),
    tokenSuffix: token.slice(-8),
    createdAt,
    expiresAt: new Date(createdAt.getTime() + CATALOGUE_SHARE_TTL_DAYS * 24 * 60 * 60 * 1000),
    revokedAt: null,
    createdBy: input.createdBy,
    createdByName: input.createdByName,
  };
  await c.catalogueShares.insertOne(doc);
  return { share: mapCatalogueShare(doc), token };
}

export async function listCatalogueShares(): Promise<CatalogueShare[]> {
  const db = await getMongoDb();
  const c = await colls(db);
  const rows = await c.catalogueShares.find({}).sort({ createdAt: -1 }).toArray();
  return rows.map(mapCatalogueShare);
}

export async function revokeCatalogueShare(id: string): Promise<boolean> {
  const db = await getMongoDb();
  const c = await colls(db);
  const result = await c.catalogueShares.updateOne({ _id: id, revokedAt: null }, { $set: { revokedAt: now() } });
  return result.matchedCount > 0;
}

export async function lookupCatalogueShare(token: string): Promise<CatalogueShareLookup> {
  if (!token || typeof token !== 'string' || token.length > 256 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return { valid: false, reason: 'invalid' };
  }
  const db = await getMongoDb();
  const c = await colls(db);
  const doc = await c.catalogueShares.findOne({ tokenHash: hashShareToken(token) });
  if (!doc) return { valid: false, reason: 'invalid' };
  if (doc.revokedAt) return { valid: false, reason: 'revoked' };
  if (doc.expiresAt.getTime() <= Date.now()) return { valid: false, reason: 'expired' };
  return { valid: true, share: mapCatalogueShare(doc) };
}



