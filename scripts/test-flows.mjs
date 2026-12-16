import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import {
  findAdminByEmail,
  getAdminProducts,
  createProduct,
  updateProduct,
  updateStock,
  getProductById,
  deleteProduct,
  getAllStorefrontProducts,
  saveUploadedImage,
  getUploadedImage,
} from '../lib/product-service.js';

async function runTests() {
  console.log('====================================================');
  console.log('GOLDEN LEAF ADMIN DASHBOARD & INVENTORY TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${testName}`);
      failed++;
    }
  }

  // 1. Initial Admin Verification
  console.log('\n--- 1. Testing Admin Security & Authentication ---');
  const admin = await findAdminByEmail('admin@goldenleafnc.com');
  assert(admin !== null, 'Admin user exists in database/store');
  assert(admin?.role === 'ADMIN', 'Admin has ADMIN role authorization');
  
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD;
  if (adminPassword) {
    const validPass = bcrypt.compareSync(adminPassword, admin?.passwordHash || '');
    assert(validPass === true, 'Admin password hash verifies correctly');
  } else {
    console.log('INITIAL_ADMIN_PASSWORD not set; skipping bcrypt hash check for current admin.');
  }

  const invalidPass = bcrypt.compareSync('WrongPassword!', admin?.passwordHash || '');
  assert(invalidPass === false, 'Invalid admin password rejected');

  // 2. Existing 16 Products & Images Preservation
  console.log('\n--- 2. Testing Product Catalog Preservation ---');
  const initialProducts = await getAdminProducts();
  assert(initialProducts.length >= 16, `All 16 products preserved (found: ${initialProducts.length})`);

  const gl101 = initialProducts.find((p) => p.id === 'gl-101');
  assert(gl101 !== undefined, 'gl-101 preserved');
  assert(gl101?.imageUrl?.includes('gl-101-nas-organic.png') === true, 'gl-101 image preserved');

  const gl116 = initialProducts.find((p) => p.id === 'gl-116');
  assert(gl116 !== undefined, 'gl-116 preserved');
  assert(gl116?.imageUrl?.includes('gl-116-storage-case-sample.jpg') === true, 'gl-116 image preserved');

  // 3. Adding a New Product
  console.log('\n--- 3. Testing Adding a New Product ---');
  const testSku = `TEST-${Date.now().toString(36).toUpperCase()}`;
  const newProduct = await createProduct(
    {
      sku: testSku,
      name: 'Artisan Reserva Hand-Rolled Churchill',
      brand: 'Golden Leaf Reserve',
      category: 'Cigars',
      description: 'Handcrafted Nicaraguan tobacco with silky Connecticut shade wrapper.',
      price: 34.5,
      initialStock: 15,
      lowStockThreshold: 5,
      tag: 'New arrival',
      isActive: true,
    },
    { id: admin?.id, name: admin?.name || 'Admin Tester' }
  );
  assert(newProduct.sku === testSku, `Product created with SKU ${testSku}`);
  assert(newProduct.stockQuantity === 15, 'Initial stock set to 15');
  assert(newProduct.price === 34.5, 'Price set to $34.50');

  // Verify unique SKU constraint
  let duplicatePrevented = false;
  try {
    await createProduct({
      sku: testSku,
      name: 'Duplicate SKU Product',
      category: 'Cigars',
      description: 'Should fail',
      price: 10,
      initialStock: 5,
    });
  } catch (e) {
    duplicatePrevented = true;
  }
  assert(duplicatePrevented, 'Duplicate SKU rejected by validation');

  // 4. Editing a Product
  console.log('\n--- 4. Testing Product Editing ---');
  const updatedProduct = await updateProduct(newProduct.id, {
    name: 'Artisan Reserva Churchill - Vintage Edition',
    price: 38.0,
    description: 'Updated premium description.',
  });
  assert(updatedProduct.name === 'Artisan Reserva Churchill - Vintage Edition', 'Product name updated');
  assert(updatedProduct.price === 38.0, 'Product price updated to $38.00');

  // 5. Updating Stock (Increase)
  console.log('\n--- 5. Testing Stock Updates & Audit History ---');
  const stockInc = await updateStock(newProduct.id, {
    mode: 'increase',
    amount: 10,
    reason: 'Received vendor delivery',
  }, { id: admin?.id, name: 'Admin Tester' });
  assert(stockInc.product.stockQuantity === 25, 'Stock increased by 10 to 25 units');
  assert(stockInc.movement.delta === 10, 'Movement delta logged as +10');
  assert(stockInc.movement.reason === 'Received vendor delivery', 'Movement reason logged');

  // 6. Setting Stock to Zero (Out of Stock Flow)
  console.log('\n--- 6. Testing Setting Stock to Zero ---');
  const stockZero = await updateStock(newProduct.id, {
    mode: 'set',
    amount: 0,
    reason: 'Inventory audit - sold out batch',
  }, { id: admin?.id, name: 'Admin Tester' });
  assert(stockZero.product.stockQuantity === 0, 'Stock set to 0 units');

  // Negative stock prevention
  let negativePrevented = false;
  try {
    await updateStock(newProduct.id, {
      mode: 'decrease',
      amount: 5,
      reason: 'Should fail',
    });
  } catch (e) {
    negativePrevented = true;
  }
  assert(negativePrevented, 'Decreasing stock below zero prevented');

  // 7. Storefront Visibility & Availability Reflection
  console.log('\n--- 7. Testing Storefront Visibility ---');
  const storefrontProducts = await getAllStorefrontProducts();
  const foundOnStorefront = storefrontProducts.find((p) => p.id === newProduct.id);
  assert(foundOnStorefront !== undefined, 'New product immediately visible on public storefront');
  assert(foundOnStorefront?.stock === 0, 'Storefront reflects stock quantity of 0');

  // 8. Server-Safe Image Upload Storage
  console.log('\n--- 8. Testing Image Upload & Storage ---');
  const sampleBuffer = Buffer.from('GIF89a\x01\x00\x01\x00\x80\x00\x00\xff\xff\xff\x00\x00\x00!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;');
  const savedImg = await saveUploadedImage('test-image.gif', 'image/gif', sampleBuffer);
  assert(savedImg.url.startsWith('/api/images/'), `Image assigned permanent API URL: ${savedImg.url}`);
  
  const retrievedImg = await getUploadedImage(savedImg.id);
  assert(retrievedImg !== null, 'Image retrieved from persistent store');
  assert(retrievedImg?.mimeType === 'image/gif', 'Image mime-type preserved');

  // 9. Server Restart Simulation & Persistence
  console.log('\n--- 9. Testing Persistence Across Server Restarts ---');
  // Re-read directly from disk without memory cache
  const storeFilePath = path.join(process.cwd(), 'data', 'goldenleaf_store.json');
  const rawDiskData = JSON.parse(fs.readFileSync(storeFilePath, 'utf8'));
  const persistedProduct = rawDiskData.products.find((p) => p.id === newProduct.id);
  assert(persistedProduct !== undefined, 'Product exists in persistent disk store');
  assert(persistedProduct?.stockQuantity === 0, 'Stock of 0 persisted to disk');
  assert(persistedProduct?.price === 38.0, 'Price update persisted to disk');

  // Clean up test product
  await deleteProduct(newProduct.id);
  console.log(`Test product ${testSku} cleaned up after verification.`);

  console.log('\n====================================================');
  console.log(`TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});
