async function testLiveServer() {
  console.log('Testing live Next.js application at http://localhost:3000...\n');
  const baseUrl = 'http://localhost:3000';
  let passed = 0;
  let failed = 0;

  function assert(condition, name) {
    if (condition) {
      console.log(`✅ PASS: ${name}`);
      passed++;
    } else {
      console.error(`❌ FAIL: ${name}`);
      failed++;
    }
  }

  // 1. Check Public Storefront
  const homeRes = await fetch(`${baseUrl}/`);
  assert(homeRes.status === 200, 'Public homepage returns 200 OK');

  // 2. Check Public Products API
  const prodRes = await fetch(`${baseUrl}/api/products`);
  assert(prodRes.status === 200, 'Public /api/products returns 200 OK');
  const prodData = await prodRes.json();
  assert(Array.isArray(prodData.products) && prodData.products.length >= 16, `Storefront has ${prodData.products?.length} products (all 16 preserved)`);

  // 3. Unauthorized Admin API Access
  const unauthRes = await fetch(`${baseUrl}/api/admin/products`);
  assert(unauthRes.status === 401, 'Unauthorized GET /api/admin/products returns 401 Unauthorized');

  const unauthUpload = await fetch(`${baseUrl}/api/admin/upload-image`, { method: 'POST' });
  assert(unauthUpload.status === 401, 'Unauthorized POST /api/admin/upload-image returns 401 Unauthorized');

  // 4. Admin Login - Invalid Password
  const badLogin = await fetch(`${baseUrl}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@goldenleafnc.com', password: 'BadPassword123' }),
  });
  assert(badLogin.status === 401, 'Invalid password returns 401 Unauthorized');

  // 5. Admin Login - Valid Credentials
  const validPassword = process.env.INITIAL_ADMIN_PASSWORD;
  if (!validPassword) {
    console.log('SKIP: INITIAL_ADMIN_PASSWORD not set in environment; admin authenticated checks (5-12) are SKIPPED, not failed.');
    console.log('\n====================================================');
    console.log(`LIVE SERVER TEST RESULTS: ${passed} PASSED, ${failed} FAILED (admin checks SKIPPED)`);
    console.log('====================================================\n');
    process.exit(failed > 0 ? 1 : 0);
  }
  const goodLogin = await fetch(`${baseUrl}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@goldenleafnc.com', password: validPassword }),
  });
  assert(goodLogin.status === 200, 'Valid credentials return 200 OK');
  const loginData = await goodLogin.json();
  assert(loginData.success === true && loginData.user?.role === 'ADMIN', 'Admin session created with ADMIN role');

  const setCookie = goodLogin.headers.get('set-cookie');
  assert(Boolean(setCookie), 'Session cookie gl_admin_session returned in response header');

  const cookieHeader = setCookie ? setCookie.split(';')[0] : '';

  // 6. Authorized GET /api/admin/products with Session Cookie
  const authProductsRes = await fetch(`${baseUrl}/api/admin/products`, {
    headers: { Cookie: cookieHeader },
  });
  assert(authProductsRes.status === 200, 'Authenticated GET /api/admin/products returns 200 OK');
  const authProductsData = await authProductsRes.json();
  assert(authProductsData.products.length >= 16, `Admin sees ${authProductsData.products.length} products`);
  assert(authProductsData.stats?.totalProducts >= 16, 'Summary stats loaded with totalProducts count');

  // 7. Add Product via Admin API
  const testSku = `LIVE-TEST-${Date.now().toString(36).toUpperCase()}`;
  const addRes = await fetch(`${baseUrl}/api/admin/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      sku: testSku,
      name: 'Cohiba Maduro 5 Genios Live Test',
      brand: 'Cohiba',
      category: 'Cigars',
      description: 'Aged dark Maduro wrapper with complex woody tasting notes.',
      price: 52.0,
      initialStock: 18,
      lowStockThreshold: 5,
      tag: 'New arrival',
      isActive: true,
    }),
  });
  assert(addRes.status === 201, `Product created via Admin API (201 Created)`);
  const addData = await addRes.json();
  const createdId = addData.product?.id;
  assert(Boolean(createdId), `Product ID assigned: ${createdId}`);

  // 8. Edit Product via Admin API
  const editRes = await fetch(`${baseUrl}/api/admin/products/${createdId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      name: 'Cohiba Maduro 5 Genios - Limited Vintage',
      price: 58.5,
    }),
  });
  assert(editRes.status === 200, 'Product edited via Admin API (200 OK)');

  // 9. Update Stock - Increase
  const stockIncRes = await fetch(`${baseUrl}/api/admin/products/${createdId}/stock`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      mode: 'increase',
      amount: 10,
      reason: 'Live replenishment batch arrival',
    }),
  });
  assert(stockIncRes.status === 200, 'Stock increased via Admin API');
  const stockIncData = await stockIncRes.json();
  assert(stockIncData.product.stockQuantity === 28, 'Stock updated to 28 units');

  // 10. Update Stock - Set to Zero (Out of Stock test)
  const stockZeroRes = await fetch(`${baseUrl}/api/admin/products/${createdId}/stock`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      mode: 'set',
      amount: 0,
      reason: 'Physical inventory audit zero out',
    }),
  });
  assert(stockZeroRes.status === 200, 'Stock set to 0 units via Admin API');
  const stockZeroData = await stockZeroRes.json();
  assert(stockZeroData.product.stockQuantity === 0, 'Stock is now 0 units');

  // 11. Verify Storefront Reflects 0 Stock
  const storefrontCheck = await fetch(`${baseUrl}/api/products`);
  const storefrontData = await storefrontCheck.json();
  const foundItem = storefrontData.products.find((p) => p.id === createdId);
  assert(foundItem !== undefined, 'Live created product appears on public storefront');
  assert(foundItem?.stock === 0, 'Storefront accurately shows stock = 0');

  // 12. Clean up test product
  const delRes = await fetch(`${baseUrl}/api/admin/products/${createdId}`, {
    method: 'DELETE',
    headers: { Cookie: cookieHeader },
  });
  assert(delRes.status === 200, 'Test product deleted cleanly');

  console.log('\n====================================================');
  console.log(`LIVE SERVER TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) process.exit(1);
}

testLiveServer().catch(console.error);
