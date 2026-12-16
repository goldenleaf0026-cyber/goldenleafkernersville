import { NextRequest, NextResponse } from 'next/server';
import { getCurrentAdmin, AuthConfigError, adminAuthUnavailableResponse } from '@/lib/session';
import { updateStock } from '@/lib/product-service';

export async function POST(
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
    const { mode, amount, reason } = body;

    if (!mode || !['set', 'increase', 'decrease'].includes(mode)) {
      return NextResponse.json(
        { error: 'Mode must be one of: "set", "increase", "decrease"' },
        { status: 400 }
      );
    }

    if (
      amount === undefined ||
      amount === null ||
      isNaN(Number(amount)) ||
      Number(amount) < 0 ||
      !Number.isInteger(Number(amount))
    ) {
      return NextResponse.json(
        { error: 'Amount must be a non-negative whole integer' },
        { status: 400 }
      );
    }

    if (!reason || !reason.trim()) {
      return NextResponse.json(
        { error: 'Adjustment reason is required for audit history' },
        { status: 400 }
      );
    }

    const result = await updateStock(
      id,
      {
        mode,
        amount: Number(amount),
        reason: reason.trim(),
      },
      { id: admin.id, name: admin.name || admin.email }
    );

    return NextResponse.json({
      success: true,
      product: result.product,
      movement: result.movement,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update stock' },
      { status: 400 }
    );
  }
}
