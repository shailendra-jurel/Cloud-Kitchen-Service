import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrManager, isErrorResponse } from "@/lib/rls-guards";
import { createServiceRoleClient } from "@/lib/supabaseServer";
import { orderActionSchema, parseOrError } from "@/lib/validators";

/**
 * GET /api/admin/orders/action?kitchen_id=<uuid>
 * List orders for a kitchen (admin/manager).
 */
export async function GET(request: NextRequest) {
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");
  if (!kitchenId) {
    return NextResponse.json({ error: "Missing kitchen_id" }, { status: 400 });
  }

  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("orders")
    .select("id, order_number, created_at, status, payment_status, total_cents, customer_note, items_snapshot, user_id")
    .eq("kitchen_id", kitchenId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

/**
 * POST /api/admin/orders/action
 * Accept or reject an order.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseOrError(orderActionSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const { order_id, action } = parsed.data;

  const supabase = createServiceRoleClient();

  // Fetch order to get kitchen_id for auth check
  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select("id, kitchen_id, status")
    .eq("id", order_id)
    .single();

  if (orderErr || !order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Auth check
  const guard = await requireAdminOrManager(order.kitchen_id);
  if (isErrorResponse(guard)) return guard;

  // Only pending orders can be accepted/rejected
  if (order.status !== "pending") {
    return NextResponse.json(
      { error: `Order is already ${order.status}` },
      { status: 400 }
    );
  }

  const newStatus = action === "accept" ? "accepted" : "rejected";

  const { data: updated, error: updateErr } = await supabase
    .from("orders")
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", order_id)
    .select()
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({ data: updated });
}
