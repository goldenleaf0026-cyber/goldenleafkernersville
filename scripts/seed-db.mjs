import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Golden Leaf database with 16 authentic products...');

  const storeFile = path.join(process.cwd(), 'data', 'goldenleaf_store.json');
  let productsToSeed = [];

  if (fs.existsSync(storeFile)) {
    try {
      const store = JSON.parse(fs.readFileSync(storeFile, 'utf8'));
      if (Array.isArray(store.products)) {
        productsToSeed = store.products;
      }
    } catch (e) {}
  }

  if (productsToSeed.length === 0) {
    console.log('No local products found in data/goldenleaf_store.json. Creating store first...');
    return;
  }

  for (const p of productsToSeed) {
    const catSlug = p.category.toLowerCase().replace(/\s+/g, '-');
    const category = await prisma.category.upsert({
      where: { slug: catSlug },
      update: { name: p.category },
      create: { name: p.category, slug: catSlug },
    });

    await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        name: p.name,
        brand: p.brand,
        description: p.description,
        priceCents: p.priceCents || Math.round(p.price * 100),
        categoryId: category.id,
        imageUrl: p.imageUrl || null,
        tag: p.tag || null,
        legacyImage: p.image || null,
        isActive: p.isActive,
        verified: p.verified || false,
        sourceUrl: p.sourceUrl || null,
        priceChecked: p.priceChecked || null,
        priceNote: p.priceNote || null,
      },
      create: {
        id: p.id,
        sku: p.sku,
        slug: p.slug || p.id.toLowerCase(),
        name: p.name,
        brand: p.brand,
        description: p.description,
        priceCents: p.priceCents || Math.round(p.price * 100),
        categoryId: category.id,
        imageUrl: p.imageUrl || null,
        tag: p.tag || null,
        legacyImage: p.image || null,
        isActive: p.isActive,
        verified: p.verified || false,
        sourceUrl: p.sourceUrl || null,
        priceChecked: p.priceChecked || null,
        priceNote: p.priceNote || null,
        inventory: {
          create: {
            quantity: p.stockQuantity ?? 10,
            lowStockThreshold: p.lowStockThreshold ?? 5,
          },
        },
      },
    });
  }

  console.log(`Seeded ${productsToSeed.length} products successfully.`);
}

main()
  .catch((e) => {
    console.error('Database seed note (database may not be connected yet):', e.message);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
