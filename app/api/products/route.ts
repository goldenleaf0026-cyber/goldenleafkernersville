import { NextResponse } from 'next/server';
import { getAllStorefrontProducts } from '@/lib/product-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const products = await getAllStorefrontProducts();
    return NextResponse.json({ products });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch storefront products' },
      { status: 500 }
    );
  }
}
