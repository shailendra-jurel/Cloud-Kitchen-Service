import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrManager, isErrorResponse } from "@/lib/rls-guards";
import { createServiceRoleClient } from "@/lib/supabaseServer";
import { categoryCreateSchema, categoryUpdateSchema, parseOrError } from "@/lib/validators";

/**
 * GET /api/admin/categories?kitchen_id=<uuid>
 * List categories for a kitchen.
 */
export async function GET(request: NextRequest) {
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  const guard = await requireAdminOrManager(kitchenId ?? undefined);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  let query = supabase
    .from("categories")
    .select("*")
    .order("position", { ascending: true });

  if (kitchenId) {
    query = query.eq("kitchen_id", kitchenId);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

/**
 * POST /api/admin/categories
 * Create a category.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseOrError(categoryCreateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const guard = await requireAdminOrManager(parsed.data.kitchen_id);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("categories")
    .insert(parsed.data)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Category name already exists in this kitchen" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}

/**
 * PATCH /api/admin/categories?id=<uuid>&kitchen_id=<uuid>
 * Update a category.
 */
export async function PATCH(request: NextRequest) {
  const categoryId = request.nextUrl.searchParams.get("id");
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  if (!categoryId || !kitchenId) {
    return NextResponse.json({ error: "Missing id or kitchen_id" }, { status: 400 });
  }

  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseOrError(categoryUpdateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("categories")
    .update(parsed.data)
    .eq("id", categoryId)
    .eq("kitchen_id", kitchenId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

/**
 * DELETE /api/admin/categories?id=<uuid>&kitchen_id=<uuid>
 * Delete a category (hard delete — items set to null category).
 */
export async function DELETE(request: NextRequest) {
  const categoryId = request.nextUrl.searchParams.get("id");
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  if (!categoryId || !kitchenId) {
    return NextResponse.json({ error: "Missing id or kitchen_id" }, { status: 400 });
  }

  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("id", categoryId)
    .eq("kitchen_id", kitchenId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
