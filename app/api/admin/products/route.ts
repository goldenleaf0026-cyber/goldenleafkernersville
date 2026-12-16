import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import {
  getAdminProducts,
  getDashboardStats,
  createProduct,
} from '@/lib/product-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error('[admin-auth] SESSION_SECRET is missing or invalid in this environment');
      return adminAuthUnavailableResponse();
    }
    throw error;
  }
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });
  }

  try {
    const products = await getAdminProducts();
    const stats = await getDashboardStats();
    return NextResponse.json({ products, stats });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch products' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  let admin;
  try {
    admin = await getCurrentAdmin();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      console.error('[admin-auth] SESSION_SECRET is missing or invalid in this environment');
      return adminAuthUnavailableResponse();
    }
    throw error;
  }
  if (!admin) {
    return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      sku,
      name,
      brand,
      category,
      description,
      price,
      initialStock,
      lowStockThreshold,
      imageUrl,
      tag,
      isActive,
    } = body;

    // Validation
    if (!sku || !sku.trim()) {
      return NextResponse.json({ error: 'Product SKU / ID is required' }, { status: 400 });
    }
    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Product name is required' }, { status: 400 });
    }
    if (!category || !category.trim()) {
      return NextResponse.json({ error: 'Category is required' }, { status: 400 });
    }
    if (price === undefined || price === null || isNaN(Number(price)) || Number(price) < 0) {
      return NextResponse.json({ error: 'Price must be a valid non-negative number' }, { status: 400 });
    }
    if (
      initialStock === undefined ||
      initialStock === null ||
      isNaN(Number(initialStock)) ||
      Number(initialStock) < 0 ||
      !Number.isInteger(Number(initialStock))
    ) {
      return NextResponse.json(
        { error: 'Initial stock must be a non-negative whole number' },
        { status: 400 }
      );
    }

    const product = await createProduct(
      {
        sku: sku.trim(),
        name: name.trim(),
        brand: brand?.trim(),
        category: category.trim(),
        description: description?.trim() || '',
        price: Number(price),
        initialStock: Number(initialStock),
        lowStockThreshold:
          lowStockThreshold !== undefined ? Number(lowStockThreshold) : 5,
        imageUrl: imageUrl?.trim() || undefined,
        tag: tag?.trim() || undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : true,
      },
      { id: admin.id, name: admin.name || admin.email }
    );

    return NextResponse.json({ success: true, product }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating product:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create product' },
      { status: 400 }
    );
  }
}
