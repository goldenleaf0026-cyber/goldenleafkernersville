import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import {
  getProductById,
  updateProduct,
  deleteProduct,
  getInventoryMovements,
} from '@/lib/product-service';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;
  const product = await getProductById(id);
  if (!product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  const movements = await getInventoryMovements(id);
  return NextResponse.json({ product, movements });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;

  try {
    const body = await request.json();
    const { name, brand, category, description, price, stockQuantity, lowStockThreshold, imageUrl, tag, isActive, sku } = body;

    if (price !== undefined && (isNaN(Number(price)) || Number(price) < 0)) {
      return NextResponse.json({ error: 'Price cannot be negative' }, { status: 400 });
    }

    const updated = await updateProduct(
      id,
      {
        name,
        brand,
        category,
        description,
        price: price !== undefined ? Number(price) : undefined,
        stockQuantity:
          stockQuantity !== undefined ? Number(stockQuantity) : undefined,
        lowStockThreshold:
          lowStockThreshold !== undefined ? Number(lowStockThreshold) : undefined,
        imageUrl,
        tag,
        isActive,
        sku,
      },
      { id: admin.id, name: admin.name || admin.email }
    );

    return NextResponse.json({ success: true, product: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update product' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

  const { id } = await params;

  try {
    const result = await deleteProduct(id, { id: admin.id, name: admin.name || admin.email });
    return NextResponse.json(result);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete product' },
      { status: 400 }
    );
  }
}
