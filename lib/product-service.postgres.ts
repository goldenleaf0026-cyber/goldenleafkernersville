import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { prisma } from './db';
import { products as initialProductsData, type Product as CatalogProduct } from './products';

export interface AdminProduct {
  id: string;
  sku: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  description: string;
  price: number; // in dollars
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

export function getAvailabilityStatus(
  isActive: boolean,
  stockQuantity: number,
  lowStockThreshold: number = 5
): AvailabilityStatus {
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
  data: string; // Base64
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

interface LocalStore {
  users: AdminUserRecord[];
  products: AdminProduct[];
  movements: StockMovementRecord[];
  images: UploadedImageData[];
  lastSeeded?: string;
}

function getFallbackAdminProducts(): AdminProduct[] {
  const now = new Date().toISOString();
  return initialProductsData.map((p) => ({
    id: p.id,
    sku: p.id.toUpperCase(),
    slug: p.id.toLowerCase(),
    name: p.name,
    brand: p.brand || 'Golden Leaf',
    category: p.category,
    description: p.description,
    price: p.price,
    priceCents: Math.round(p.price * 100),
    stockQuantity: p.stock ?? 10,
    lowStockThreshold: 5,
    isActive: true,
    imageUrl: p.imageUrl,
    image: p.image || 'tobacco',
    tag: p.tag,
    verified: p.verified,
    sourceUrl: p.sourceUrl,
    priceChecked: p.priceChecked,
    priceNote: p.priceNote,
    specifications: undefined,
    createdAt: now,
    updatedAt: now,
  }));
}

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'goldenleaf_store.json');
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' || !!process.env.VERCEL;

function assertLocalStoreAllowed(): void {
  if (IS_PRODUCTION) {
    throw new Error(
      'Local JSON data store is disabled in production. Set DATABASE_URL to a PostgreSQL database.'
    );
  }
}

function ensureDataDir(): void {
  assertLocalStoreAllowed();
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadLocalStore(): LocalStore {
  assertLocalStoreAllowed();
  ensureDataDir();
  let existingUsers: AdminUserRecord[] = [];
  let existingImages: UploadedImageData[] = [];
  let existingMovements: StockMovementRecord[] = [];

  if (fs.existsSync(STORE_FILE)) {
    try {
      const content = fs.readFileSync(STORE_FILE, 'utf8');
      const data = JSON.parse(content);
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        return data;
      }
      if (data && Array.isArray(data.users)) existingUsers = data.users;
      if (data && Array.isArray(data.images)) existingImages = data.images;
      if (data && Array.isArray(data.movements)) existingMovements = data.movements;
    } catch (e) {
      console.error('Error reading local store file, reinitializing', e);
    }
  }

  const now = new Date().toISOString();
  const products = getFallbackAdminProducts();

  const initialMovements: StockMovementRecord[] =
    existingMovements.length > 0
      ? existingMovements
      : products.map((p) => ({
          id: `mov-${p.id}-init`,
          productId: p.id,
          actorName: 'System Seeder',
          delta: p.stockQuantity,
          newQuantity: p.stockQuantity,
          reason: 'Initial catalog stock import',
          createdAt: now,
        }));

  const store: LocalStore = {
    users: existingUsers,
    products,
    movements: initialMovements,
    images: existingImages,
    lastSeeded: now,
  };

  saveLocalStore(store);
  return store;
}

function saveLocalStore(store: LocalStore): void {
  assertLocalStoreAllowed();
  ensureDataDir();
  fs.writeFileSync(STORE_FILE, JSON.stringify(store, null, 2), 'utf8');
}

let isPrismaAvailable: boolean | null = null;

async function checkPrisma(): Promise<boolean> {
  if (isPrismaAvailable !== null) return isPrismaAvailable;
  try {
    // Quick test query with 2s timeout
    const testPromise = prisma.$queryRaw`SELECT 1`;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Prisma timeout')), 1500)
    );
    await Promise.race([testPromise, timeoutPromise]);
    isPrismaAvailable = true;
    return true;
  } catch {
    if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
      console.warn('[db] PostgreSQL unavailable; local development JSON fallback will be used');
    } else {
      console.warn('[db] PostgreSQL connection check failed; application will respond with a controlled error');
    }
    isPrismaAvailable = false;
    return false;
  }
}

// ==============================================================================
// PRODUCT & INVENTORY MANAGEMENT API
// ==============================================================================

function mapAdminProduct(p: any): AdminProduct {
  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    brand: p.brand || 'Golden Leaf',
    category: p.category?.name || 'Uncategorized',
    description: p.description,
    price: p.priceCents / 100,
    priceCents: p.priceCents,
    salePriceCents: p.salePriceCents,
    stockQuantity: p.inventory?.quantity ?? 0,
    lowStockThreshold: p.inventory?.lowStockThreshold ?? 5,
    isActive: p.isActive,
    imageUrl: p.imageUrl || undefined,
    image: p.legacyImage || 'tobacco',
    tag: p.tag || undefined,
    verified: p.verified,
    sourceUrl: p.sourceUrl || undefined,
    priceChecked: p.priceChecked || undefined,
    priceNote: p.priceNote || undefined,
    specifications: p.specifications,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function mapStockMovement(r: any): StockMovementRecord {
  return {
    id: r.id,
    productId: r.productId,
    actorUserId: r.actorUserId,
    actorName: r.actorName,
    delta: r.delta,
    newQuantity: r.newQuantity,
    reason: r.reason,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function getAllStorefrontProducts(): Promise<CatalogProduct[]> {
  const isDb = await checkPrisma();
  if (isDb) {
    const dbProducts = await prisma.product.findMany({
      where: { isActive: true },
      include: { inventory: true, category: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    return dbProducts.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand || 'Golden Leaf',
      category: p.category?.name || 'Tobacco',
      price: p.priceCents / 100,
      image: p.legacyImage || 'tobacco',
      imageUrl: p.imageUrl || undefined,
      tag: p.tag || undefined,
      description: p.description,
      stock: p.inventory?.quantity ?? 0,
      verified: p.verified,
      sourceUrl: p.sourceUrl || undefined,
      priceChecked: p.priceChecked || undefined,
      priceNote: p.priceNote || undefined,
    }));
  }

  if (IS_PRODUCTION) {
    return initialProductsData.map((p) => ({ ...p }));
  }

  const store = loadLocalStore();
  return store.products
    .filter((p) => p.isActive)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      category: p.category,
      price: p.price,
      image: p.image || 'tobacco',
      imageUrl: p.imageUrl,
      tag: p.tag,
      description: p.description,
      stock: p.stockQuantity,
      verified: p.verified,
      sourceUrl: p.sourceUrl,
      priceChecked: p.priceChecked,
      priceNote: p.priceNote,
    }));
}

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const isDb = await checkPrisma();
  if (isDb) {
    const dbProducts = await prisma.product.findMany({
      include: { inventory: true, category: true },
      orderBy: { createdAt: 'desc' },
    });
    return dbProducts.map(mapAdminProduct);
  }

  const store = loadLocalStore();
  return store.products;
}

export async function getProductById(id: string): Promise<AdminProduct | null> {
  const isDb = await checkPrisma();
  if (isDb) {
    const p = await prisma.product.findFirst({
      where: { OR: [{ id }, { sku: id.toUpperCase() }] },
      include: { inventory: true, category: true },
    });
    return p ? mapAdminProduct(p) : null;
  }

  if (IS_PRODUCTION) {
    const found = getFallbackAdminProducts().find(
      (p) => p.id === id || p.sku.toLowerCase() === id.toLowerCase()
    );
    return found || null;
  }

  const store = loadLocalStore();
  const found = store.products.find((p) => p.id === id || p.sku.toLowerCase() === id.toLowerCase());
  return found || null;
}

export async function createProduct(
  data: {
    sku: string;
    name: string;
    brand?: string;
    category: string;
    description: string;
    price: number;
    initialStock: number;
    lowStockThreshold?: number;
    imageUrl?: string;
    tag?: string;
    isActive?: boolean;
  },
  actor?: { id?: string; name?: string }
): Promise<AdminProduct> {
  const now = new Date().toISOString();
  const cleanSku = data.sku.trim().toUpperCase();
  const cleanName = data.name.trim();
  const cleanCategory = data.category.trim();
  const price = Number(data.price);
  const initialStock = Math.max(0, Math.floor(Number(data.initialStock) || 0));
  const lowStockThreshold = Math.max(0, Math.floor(Number(data.lowStockThreshold ?? 5)));
  const isActive = data.isActive !== undefined ? Boolean(data.isActive) : true;

  if (!cleanSku || !cleanName || !cleanCategory) {
    throw new Error('SKU, Name, and Category are required');
  }
  if (isNaN(price) || price < 0) {
    throw new Error('Price must be a non-negative number');
  }

  const isDb = await checkPrisma();
  if (isDb) {
    const existing = await prisma.product.findFirst({
      where: { OR: [{ sku: cleanSku }, { slug: cleanSku.toLowerCase() }] },
    });
    if (existing) {
      throw new Error(`A product with SKU "${cleanSku}" already exists`);
    }

    const categorySlug = cleanCategory.toLowerCase().replace(/\s+/g, '-');
    let category = await prisma.category.findUnique({ where: { slug: categorySlug } });
    if (!category) {
      category = await prisma.category.create({
        data: { name: cleanCategory, slug: categorySlug },
      });
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        const product = await tx.product.create({
          data: {
            sku: cleanSku,
            slug: cleanSku.toLowerCase(),
            name: cleanName,
            brand: data.brand?.trim() || 'Golden Leaf',
            description: data.description || '',
            priceCents: Math.round(price * 100),
            categoryId: category.id,
            imageUrl: data.imageUrl || null,
            tag: data.tag || null,
            isActive,
            inventory: {
              create: {
                quantity: initialStock,
                lowStockThreshold,
              },
            },
          },
          include: { inventory: true, category: true },
        });

        await tx.inventoryMovement.create({
          data: {
            productId: product.id,
            actorUserId: actor?.id || null,
            actorName: actor?.name || 'Administrator',
            delta: initialStock,
            newQuantity: initialStock,
            reason: 'Initial stock on product creation',
          },
        });

        return product;
      });

      return mapAdminProduct(created);
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new Error(`A product with SKU "${cleanSku}" already exists`);
      }
      throw e;
    }
  }

  // Persistent Local Store
  const store = loadLocalStore();
  const existing = store.products.find(
    (p) => p.sku.toUpperCase() === cleanSku || p.id.toLowerCase() === cleanSku.toLowerCase()
  );
  if (existing) {
    throw new Error(`A product with SKU "${cleanSku}" already exists`);
  }

  const newId = `gl-${Date.now().toString(36)}`;
  const newProduct: AdminProduct = {
    id: newId,
    sku: cleanSku,
    slug: cleanSku.toLowerCase(),
    name: cleanName,
    brand: data.brand?.trim() || 'Golden Leaf',
    category: cleanCategory,
    description: data.description || '',
    price,
    priceCents: Math.round(price * 100),
    stockQuantity: initialStock,
    lowStockThreshold,
    isActive,
    imageUrl: data.imageUrl,
    image: 'tobacco',
    tag: data.tag,
    createdAt: now,
    updatedAt: now,
  };

  store.products.unshift(newProduct);
  store.movements.push({
    id: `mov-${Date.now().toString(36)}`,
    productId: newId,
    actorUserId: actor?.id || null,
    actorName: actor?.name || 'Administrator',
    delta: initialStock,
    newQuantity: initialStock,
    reason: 'Initial stock on product creation',
    createdAt: now,
  });

  saveLocalStore(store);
  return newProduct;
}

export async function updateProduct(
  id: string,
  data: {
    name?: string;
    brand?: string;
    category?: string;
    description?: string;
    price?: number;
    stockQuantity?: number;
    lowStockThreshold?: number;
    imageUrl?: string;
    tag?: string;
    isActive?: boolean;
    sku?: string;
  },
  actor?: { id?: string; name?: string }
): Promise<AdminProduct> {
  const isDb = await checkPrisma();
  if (isDb) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { inventory: true },
    });
    if (!existing) throw new Error('Product not found');

    if (data.name !== undefined && !data.name.trim()) {
      throw new Error('Product name is required');
    }
    if (data.sku !== undefined && !data.sku.trim()) {
      throw new Error('Product SKU is required');
    }
    if (data.price !== undefined && (!Number.isFinite(Number(data.price)) || Number(data.price) < 0)) {
      throw new Error('Price must be a valid non-negative number');
    }
    if (
      data.stockQuantity !== undefined &&
      (!Number.isInteger(Number(data.stockQuantity)) || Number(data.stockQuantity) < 0)
    ) {
      throw new Error('Stock quantity must be a non-negative whole number');
    }
    if (
      data.lowStockThreshold !== undefined &&
      (!Number.isInteger(Number(data.lowStockThreshold)) || Number(data.lowStockThreshold) < 0)
    ) {
      throw new Error('Low stock threshold must be a non-negative whole number');
    }

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.brand !== undefined) updateData.brand = data.brand.trim();
    if (data.description !== undefined) updateData.description = data.description;
    if (data.price !== undefined) updateData.priceCents = Math.round(Number(data.price) * 100);
    if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl.trim() || null;
    if (data.tag !== undefined) updateData.tag = data.tag.trim() || null;
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);
    if (data.sku !== undefined) updateData.sku = data.sku.trim().toUpperCase();
    updateData.updatedAt = new Date();

    if (data.category !== undefined) {
      const catName = data.category.trim();
      if (!catName) throw new Error('Category is required');
      const catSlug = catName.toLowerCase().replace(/\s+/g, '-');
      let cat = await prisma.category.findUnique({ where: { slug: catSlug } });
      if (!cat) {
        cat = await prisma.category.create({
          data: { name: catName, slug: catSlug },
        });
      }
      updateData.categoryId = cat.id;
    }

    const currentStock = existing.inventory?.quantity ?? 0;
    const nextStock =
      data.stockQuantity !== undefined
        ? Math.max(0, Math.floor(Number(data.stockQuantity)))
        : currentStock;
    const nextThreshold =
      data.lowStockThreshold !== undefined
        ? Math.max(0, Math.floor(Number(data.lowStockThreshold)))
        : existing.inventory?.lowStockThreshold ?? 5;
    const stockDelta = data.stockQuantity !== undefined ? nextStock - currentStock : 0;

    try {
      const result = await prisma.$transaction(async (tx) => {
        const updated = await tx.product.update({
          where: { id },
          data: updateData,
          include: { inventory: true, category: true },
        });

        let inventory = updated.inventory;
        if (data.stockQuantity !== undefined || data.lowStockThreshold !== undefined) {
          inventory = await tx.inventory.upsert({
            where: { productId: id },
            update: {
              ...(data.stockQuantity !== undefined ? { quantity: nextStock } : {}),
              ...(data.lowStockThreshold !== undefined
                ? { lowStockThreshold: nextThreshold }
                : {}),
            },
            create: {
              productId: id,
              quantity: nextStock,
              lowStockThreshold: nextThreshold,
            },
          });
        }

        if (stockDelta !== 0) {
          await tx.inventoryMovement.create({
            data: {
              productId: id,
              actorUserId: actor?.id || null,
              actorName: actor?.name || 'Administrator',
              delta: stockDelta,
              newQuantity: nextStock,
              reason: 'Stock adjusted via product edit',
            },
          });
        }

        return { updated, inventory };
      });

      return mapAdminProduct({ ...result.updated, inventory: result.inventory });
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new Error(`SKU "${updateData.sku}" is already used by another product`);
      }
      throw e;
    }
  }

  // Local store
  const store = loadLocalStore();
  const index = store.products.findIndex((p) => p.id === id);
  if (index === -1) throw new Error('Product not found');

  const p = store.products[index];
  const now = new Date().toISOString();

  if (data.sku && data.sku.trim().toUpperCase() !== p.sku) {
    const dup = store.products.find(
      (item) => item.id !== id && item.sku === data.sku!.trim().toUpperCase()
    );
    if (dup) throw new Error(`SKU "${data.sku}" is already used by another product`);
    p.sku = data.sku.trim().toUpperCase();
  }

  if (data.name !== undefined) p.name = data.name.trim();
  if (data.brand !== undefined) p.brand = data.brand.trim();
  if (data.category !== undefined) p.category = data.category.trim();
  if (data.description !== undefined) p.description = data.description;
  if (data.price !== undefined) {
    const pr = Number(data.price);
    if (pr < 0) throw new Error('Price cannot be negative');
    p.price = pr;
    p.priceCents = Math.round(pr * 100);
  }
  if (data.lowStockThreshold !== undefined) {
    p.lowStockThreshold = Math.max(0, Math.floor(Number(data.lowStockThreshold)));
  }
  if (data.stockQuantity !== undefined) {
    const sq = Math.max(0, Math.floor(Number(data.stockQuantity)));
    const delta = sq - p.stockQuantity;
    p.stockQuantity = sq;
    if (delta !== 0) {
      store.movements.unshift({
        id: `mov-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
        productId: id,
        actorUserId: actor?.id || null,
        actorName: actor?.name || 'Administrator',
        delta,
        newQuantity: sq,
        reason: 'Direct stock edit in product details',
        createdAt: now,
      });
    }
  }
  if (data.imageUrl !== undefined) p.imageUrl = data.imageUrl;
  if (data.tag !== undefined) p.tag = data.tag;
  if (data.isActive !== undefined) p.isActive = Boolean(data.isActive);
  p.updatedAt = now;

  saveLocalStore(store);
  return p;
}

export async function updateStock(
  productId: string,
  options: {
    mode: 'set' | 'increase' | 'decrease';
    amount: number;
    reason: string;
  },
  actor?: { id?: string; name?: string }
): Promise<{ product: AdminProduct; movement: StockMovementRecord }> {
  if (!Number.isInteger(Number(options.amount)) || Number(options.amount) < 0) {
    throw new Error('Amount must be a non-negative whole integer');
  }

  const isDb = await checkPrisma();
  if (isDb) {
    const existing = await prisma.product.findUnique({
      where: { id: productId },
      include: { inventory: true, category: true },
    });
    if (!existing) throw new Error('Product not found');

    const currentQty = existing.inventory?.quantity ?? 0;
    const amount = Math.floor(Number(options.amount));
    let newQty = currentQty;
    let delta = 0;

    if (options.mode === 'set') {
      newQty = amount;
      delta = newQty - currentQty;
    } else if (options.mode === 'increase') {
      newQty = currentQty + amount;
      delta = amount;
    } else if (options.mode === 'decrease') {
      if (currentQty - amount < 0) {
        throw new Error(
          `Cannot decrease stock below 0 (current: ${currentQty}, requested: -${amount})`
        );
      }
      newQty = currentQty - amount;
      delta = -amount;
    } else {
      throw new Error('Invalid stock adjustment mode');
    }

    const reason = options.reason?.trim() || 'Manual stock update';
    const result = await prisma.$transaction(async (tx) => {
      await tx.inventory.upsert({
        where: { productId },
        update: { quantity: newQty },
        create: { productId, quantity: newQty },
      });
      const updated = await tx.product.update({
        where: { id: productId },
        data: { updatedAt: new Date() },
        include: { inventory: true, category: true },
      });
      const movement = await tx.inventoryMovement.create({
        data: {
          productId,
          actorUserId: actor?.id || null,
          actorName: actor?.name || 'Administrator',
          delta,
          newQuantity: newQty,
          reason,
        },
      });
      return { updated, movement };
    });

    return {
      product: mapAdminProduct(result.updated),
      movement: mapStockMovement(result.movement),
    };
  }

  const store = loadLocalStore();
  const prod = store.products.find((p) => p.id === productId);
  if (!prod) throw new Error('Product not found');

  const currentQty = prod.stockQuantity;
  const amount = Math.floor(Number(options.amount));
  let newQty = currentQty;
  let delta = 0;

  if (options.mode === 'set') {
    newQty = amount;
    delta = newQty - currentQty;
  } else if (options.mode === 'increase') {
    newQty = currentQty + amount;
    delta = amount;
  } else if (options.mode === 'decrease') {
    if (currentQty - amount < 0) {
      throw new Error(
        `Cannot decrease stock below 0 (current: ${currentQty}, requested: -${amount})`
      );
    }
    newQty = currentQty - amount;
    delta = -amount;
  } else {
    throw new Error('Invalid stock adjustment mode');
  }

  const now = new Date().toISOString();
  prod.stockQuantity = newQty;
  prod.updatedAt = now;

  const movement: StockMovementRecord = {
    id: `mov-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
    productId,
    actorUserId: actor?.id || null,
    actorName: actor?.name || 'Administrator',
    delta,
    newQuantity: newQty,
    reason: options.reason?.trim() || 'Manual stock update',
    createdAt: now,
  };

  store.movements.unshift(movement);
  saveLocalStore(store);

  return { product: prod, movement };
}

export async function deleteProduct(
  id: string,
  actor?: { id?: string; name?: string }
): Promise<{ success: boolean; message: string; archivedOnly?: boolean }> {
  const isDb = await checkPrisma();
  if (isDb) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { orderItems: { select: { id: true }, take: 1 } },
    });
    if (!existing) throw new Error('Product not found');

    if (existing.orderItems.length > 0) {
      await prisma.product.update({
        where: { id },
        data: { isActive: false, status: 'ARCHIVED' },
      });
      return {
        success: true,
        message:
          'Product is referenced in existing orders, so it was safely deactivated/archived rather than permanently deleted.',
        archivedOnly: true,
      };
    }

    await prisma.$transaction([
      prisma.inventoryMovement.deleteMany({ where: { productId: id } }),
      prisma.inventory.deleteMany({ where: { productId: id } }),
      prisma.product.delete({ where: { id } }),
    ]);

    return { success: true, message: `Product "${existing.name}" was successfully deleted.` };
  }

  const store = loadLocalStore();
  const index = store.products.findIndex((p) => p.id === id);
  if (index === -1) throw new Error('Product not found');

  const prod = store.products[index];
  store.products.splice(index, 1);
  saveLocalStore(store);
  return { success: true, message: `Product "${prod.name}" was successfully deleted.` };
}

export async function getInventoryMovements(productId: string): Promise<StockMovementRecord[]> {
  const isDb = await checkPrisma();
  if (isDb) {
    const rows = await prisma.inventoryMovement.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapStockMovement);
  }

  const store = loadLocalStore();
  return store.movements.filter((m) => m.productId === productId);
}

export async function getDashboardStats() {
  const products = await getAdminProducts();
  const totalProducts = products.length;
  const availableProducts = products.filter((p) => p.isActive && p.stockQuantity > 0).length;
  const outOfStockProducts = products.filter((p) => p.isActive && p.stockQuantity === 0).length;
  const lowStockProducts = products.filter(
    (p) => p.isActive && p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold
  ).length;
  const totalUnits = products.reduce((acc, p) => acc + (p.stockQuantity || 0), 0);
  const inactiveProducts = products.filter((p) => !p.isActive).length;

  return {
    totalProducts,
    availableProducts,
    outOfStockProducts,
    lowStockProducts,
    totalUnits,
    inactiveProducts,
  };
}

// ==============================================================================
// IMAGE STORAGE SERVICE (Production & Serverless Safe)
// ==============================================================================

export async function saveUploadedImage(
  filename: string,
  mimeType: string,
  buffer: Buffer
): Promise<{ id: string; url: string; filename: string }> {
  const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];
  if (!allowedMimeTypes.includes(mimeType.toLowerCase())) {
    throw new Error(`Invalid file type (${mimeType}). Allowed: JPG, PNG, WEBP, AVIF, GIF`);
  }

  const maxSizeBytes = 5 * 1024 * 1024; // 5MB
  if (buffer.length > maxSizeBytes) {
    throw new Error('Image file is too large. Maximum size is 5MB.');
  }

  const base64Data = buffer.toString('base64');
  const now = new Date().toISOString();
  const id = `img_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;

  const isDb = await checkPrisma();
  if (isDb) {
    const created = await prisma.uploadedImage.create({
      data: {
        filename,
        mimeType,
        data: base64Data,
        sizeBytes: buffer.length,
      },
    });
    return {
      id: created.id,
      url: `/api/images/${created.id}`,
      filename: created.filename,
    };
  }

  // Persistent Local Store
  const store = loadLocalStore();
  store.images.push({
    id,
    filename,
    mimeType,
    data: base64Data,
    sizeBytes: buffer.length,
    createdAt: now,
  });
  saveLocalStore(store);

  return {
    id,
    url: `/api/images/${id}`,
    filename,
  };
}

export async function getUploadedImage(id: string): Promise<UploadedImageData | null> {
  const isDb = await checkPrisma();
  if (isDb) {
    const img = await prisma.uploadedImage.findUnique({ where: { id } });
    if (!img) return null;
    return {
      id: img.id,
      filename: img.filename,
      mimeType: img.mimeType,
      data: img.data,
      sizeBytes: img.sizeBytes,
      createdAt: img.createdAt.toISOString(),
    };
  }

  const store = loadLocalStore();
  const img = store.images.find((i) => i.id === id);
  return img || null;
}

// ==============================================================================
// ADMIN AUTHENTICATION & USER MANAGEMENT
// ==============================================================================

export async function getAdminCount(): Promise<number> {
  const isDb = await checkPrisma();
  if (isDb) {
    return prisma.user.count({ where: { role: 'ADMIN' } });
  }
  const store = loadLocalStore();
  return store.users.filter((u) => u.role === 'ADMIN').length;
}

export async function findAdminByEmail(email: string): Promise<AdminUserRecord | null> {
  const cleanEmail = email.trim().toLowerCase();
  const isDb = await checkPrisma();
  if (isDb) {
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user || user.role !== 'ADMIN') return null;
    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  const store = loadLocalStore();
  const user = store.users.find((u) => u.email.toLowerCase() === cleanEmail && u.role === 'ADMIN');
  return user || null;
}

export async function createAdminUser(
  email: string,
  plainPassword: string,
  name?: string
): Promise<AdminUserRecord> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !plainPassword) {
    throw new Error('Email and password are required');
  }
  if (plainPassword.length < 8) {
    throw new Error('Password must be at least 8 characters long');
  }

  const passwordHash = await bcrypt.hash(plainPassword, 10);
  const now = new Date().toISOString();

  const isDb = await checkPrisma();
  if (isDb) {
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return {
        id: existing.id,
        email: existing.email,
        passwordHash: existing.passwordHash,
        name: existing.name,
        role: existing.role,
        isActive: existing.isActive,
        createdAt: existing.createdAt.toISOString(),
        updatedAt: existing.updatedAt.toISOString(),
      };
    }
    const user = await prisma.user.create({
      data: {
        email: cleanEmail,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
        name: name || 'Golden Leaf Admin',
      },
    });
    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  const store = loadLocalStore();
  const existing = store.users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existing) {
    console.log(`[Admin Init] Admin already exists (${cleanEmail}); leaving account unchanged`);
    return existing;
  }
  const userRecord: AdminUserRecord = {
    id: `usr_${Date.now().toString(36)}`,
    email: cleanEmail,
    passwordHash,
    name: name || 'Golden Leaf Admin',
    role: 'ADMIN',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  store.users.push(userRecord);
  saveLocalStore(store);
  return userRecord;
}

export async function ensureDefaultAdminExists(): Promise<void> {
  const email = process.env.INITIAL_ADMIN_EMAIL;
  const password = process.env.INITIAL_ADMIN_PASSWORD;
  if (!email || !password) {
    return;
  }
  if (password.length < 8) {
    console.warn('[Admin Init] INITIAL_ADMIN_PASSWORD is shorter than 8 characters; skipping bootstrap');
    return;
  }
  try {
    const count = await getAdminCount();
    if (count > 0) {
      return;
    }
    console.log(`[Admin Init] Creating initial administrator: ${email}`);
    await createAdminUser(email, password, 'Store Administrator');
  } catch (e) {
    console.warn('[Admin Init] Could not verify admin account; skipping bootstrap', e);
  }
}
