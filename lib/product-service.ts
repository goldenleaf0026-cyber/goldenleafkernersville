import type * as Postgres from './product-service.postgres';
import { isMongoBackend } from './data-backend';

export type {
  AdminProduct,
  AvailabilityStatus,
  StockMovementRecord,
  UploadedImageData,
  AdminUserRecord,
} from './product-service.postgres';
export type {
  CatalogueShare,
  SharedCatalogueProduct,
  CatalogueShareLookup,
} from './product-service.mongo';
import type { AvailabilityStatus } from './product-service.postgres';

// Keep this pure helper independent of either database implementation.
export function getAvailabilityStatus(isActive: boolean, stockQuantity: number, lowStockThreshold = 5): AvailabilityStatus {
  if (!isActive) return 'INACTIVE';
  if (stockQuantity <= 0) return 'OUT_OF_STOCK';
  if (stockQuantity <= lowStockThreshold) return 'LOW_STOCK';
  return 'IN_STOCK';
}

async function postgres() {
  return import('./product-service.postgres');
}

async function mongo() {
  return import('./product-service.mongo');
}

export async function getAllStorefrontProducts() {
  return isMongoBackend() ? (await mongo()).getAllStorefrontProducts() : (await postgres()).getAllStorefrontProducts();
}
export async function getAdminProducts() {
  return isMongoBackend() ? (await mongo()).getAdminProducts() : (await postgres()).getAdminProducts();
}
export async function getProductById(id: string) {
  return isMongoBackend() ? (await mongo()).getProductById(id) : (await postgres()).getProductById(id);
}
export async function createProduct(...args: Parameters<typeof Postgres.createProduct>) {
  return isMongoBackend() ? (await mongo()).createProduct(...args) : (await postgres()).createProduct(...args);
}
export async function updateProduct(...args: Parameters<typeof Postgres.updateProduct>) {
  return isMongoBackend() ? (await mongo()).updateProduct(...args) : (await postgres()).updateProduct(...args);
}
export async function updateStock(...args: Parameters<typeof Postgres.updateStock>) {
  return isMongoBackend() ? (await mongo()).updateStock(...args) : (await postgres()).updateStock(...args);
}
export async function deleteProduct(...args: Parameters<typeof Postgres.deleteProduct>) {
  return isMongoBackend() ? (await mongo()).deleteProduct(...args) : (await postgres()).deleteProduct(...args);
}
export async function getInventoryMovements(productId: string) {
  return isMongoBackend() ? (await mongo()).getInventoryMovements(productId) : (await postgres()).getInventoryMovements(productId);
}
export async function getDashboardStats() {
  return isMongoBackend() ? (await mongo()).getDashboardStats() : (await postgres()).getDashboardStats();
}
export async function saveUploadedImage(filename: string, mimeType: string, buffer: Buffer) {
  return isMongoBackend() ? (await mongo()).saveUploadedImage(filename, mimeType, buffer) : (await postgres()).saveUploadedImage(filename, mimeType, buffer);
}
export async function getUploadedImage(id: string) {
  return isMongoBackend() ? (await mongo()).getUploadedImage(id) : (await postgres()).getUploadedImage(id);
}
export async function getAdminCount() {
  return isMongoBackend() ? (await mongo()).getAdminCount() : (await postgres()).getAdminCount();
}
export async function findAdminByEmail(email: string) {
  return isMongoBackend() ? (await mongo()).findAdminByEmail(email) : (await postgres()).findAdminByEmail(email);
}
export async function createAdminUser(email: string, plainPassword: string, name?: string) {
  return isMongoBackend() ? (await mongo()).createAdminUser(email, plainPassword, name) : (await postgres()).createAdminUser(email, plainPassword, name);
}
export async function ensureDefaultAdminExists() {
  return isMongoBackend() ? (await mongo()).ensureDefaultAdminExists() : (await postgres()).ensureDefaultAdminExists();
}

function shareBackendUnavailable(): never {
  throw new Error('Shareable catalogues require the MongoDB backend.');
}

export async function getSharedCatalogueProducts() {
  return isMongoBackend() ? (await mongo()).getSharedCatalogueProducts() : shareBackendUnavailable();
}
export async function createCatalogueShare(...args: Parameters<typeof import('./product-service.mongo').createCatalogueShare>) {
  return isMongoBackend() ? (await mongo()).createCatalogueShare(...args) : shareBackendUnavailable();
}
export async function listCatalogueShares() {
  return isMongoBackend() ? (await mongo()).listCatalogueShares() : shareBackendUnavailable();
}
export async function revokeCatalogueShare(...args: Parameters<typeof import('./product-service.mongo').revokeCatalogueShare>) {
  return isMongoBackend() ? (await mongo()).revokeCatalogueShare(...args) : shareBackendUnavailable();
}
export async function lookupCatalogueShare(...args: Parameters<typeof import('./product-service.mongo').lookupCatalogueShare>) {
  return isMongoBackend() ? (await mongo()).lookupCatalogueShare(...args) : shareBackendUnavailable();
}
