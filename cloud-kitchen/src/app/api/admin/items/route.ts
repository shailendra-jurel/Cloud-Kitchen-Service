import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrManager, isErrorResponse } from "@/lib/rls-guards";
import { createServiceRoleClient } from "@/lib/supabaseServer";
import {
  itemCreateSchema,
  itemUpdateSchema,
  variantCreateSchema,
  variantUpdateSchema,
  addonCreateSchema,
  addonUpdateSchema,
  itemAddonLinkSchema,
  parseOrError,
} from "@/lib/validators";

/**
 * GET /api/admin/items?kitchen_id=<uuid>
 * List items for a kitchen, with category name joined.
 */
export async function GET(request: NextRequest) {
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  const guard = await requireAdminOrManager(kitchenId ?? undefined);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  let query = supabase
    .from("items")
    .select("*, categories(name), item_images(id, url, position)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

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
 * POST /api/admin/items
 * Create a new item.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Determine action from body
  const action = (body as Record<string, unknown>)?._action;

  // ─── Variant operations ───────────────────────────
  if (action === "create_variant") {
    const parsed = parseOrError(variantCreateSchema, body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
    }

    // Get kitchen_id from item
    const supabase = createServiceRoleClient();
    const { data: item } = await supabase
      .from("items")
      .select("kitchen_id")
      .eq("id", parsed.data.item_id)
      .single();

    if (!item) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    const guard = await requireAdminOrManager(item.kitchen_id);
    if (isErrorResponse(guard)) return guard;

    const { data, error } = await supabase
      .from("item_variants")
      .insert(parsed.data)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (action === "update_variant") {
    const variantId = (body as Record<string, unknown>)?.variant_id as string;
    if (!variantId) {
      return NextResponse.json({ error: "Missing variant_id" }, { status: 400 });
    }

    const parsed = parseOrError(variantUpdateSchema, body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    // Get kitchen from variant -> item
    const { data: variant } = await supabase
      .from("item_variants")
      .select("item_id, items(kitchen_id)")
      .eq("id", variantId)
      .single();

    if (!variant) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const variantAny = variant as any;
    const kitchenId: string = variantAny.items?.kitchen_id ?? variantAny.items?.[0]?.kitchen_id;
    const guard = await requireAdminOrManager(kitchenId);
    if (isErrorResponse(guard)) return guard;

    const { data, error } = await supabase
      .from("item_variants")
      .update(parsed.data)
      .eq("id", variantId)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
  }

  if (action === "delete_variant") {
    const variantId = (body as Record<string, unknown>)?.variant_id as string;
    if (!variantId) {
      return NextResponse.json({ error: "Missing variant_id" }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    const { data: variant } = await supabase
      .from("item_variants")
      .select("item_id, items(kitchen_id)")
      .eq("id", variantId)
      .single();

    if (!variant) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const delVariantAny = variant as any;
    const kitchenId: string = delVariantAny.items?.kitchen_id ?? delVariantAny.items?.[0]?.kitchen_id;
    const guard = await requireAdminOrManager(kitchenId);
    if (isErrorResponse(guard)) return guard;

    const { error } = await supabase.from("item_variants").delete().eq("id", variantId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  // ─── Addon operations ─────────────────────────────
  if (action === "create_addon") {
    const parsed = parseOrError(addonCreateSchema, body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
    }

    const guard = await requireAdminOrManager(parsed.data.kitchen_id);
    if (isErrorResponse(guard)) return guard;

    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from("addons")
      .insert(parsed.data)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (action === "link_addon") {
    const parsed = parseOrError(itemAddonLinkSchema, body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    const { data: item } = await supabase
      .from("items")
      .select("kitchen_id")
      .eq("id", parsed.data.item_id)
      .single();

    if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    const guard = await requireAdminOrManager(item.kitchen_id);
    if (isErrorResponse(guard)) return guard;

    const { error } = await supabase.from("item_addons").insert(parsed.data);
    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "Already linked" }, { status: 409 });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true }, { status: 201 });
  }

  if (action === "unlink_addon") {
    const parsed = parseOrError(itemAddonLinkSchema, body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
    }

    const supabase = createServiceRoleClient();

    const { data: item } = await supabase
      .from("items")
      .select("kitchen_id")
      .eq("id", parsed.data.item_id)
      .single();

    if (!item) return NextResponse.json({ error: "Item not found" }, { status: 404 });

    const guard = await requireAdminOrManager(item.kitchen_id);
    if (isErrorResponse(guard)) return guard;

    const { error } = await supabase
      .from("item_addons")
      .delete()
      .eq("item_id", parsed.data.item_id)
      .eq("addon_id", parsed.data.addon_id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  }

  // ─── Default: Create Item ─────────────────────────
  const parsed = parseOrError(itemCreateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const guard = await requireAdminOrManager(parsed.data.kitchen_id);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  // Auto-generate slug if not provided
  const slug =
    parsed.data.slug ||
    parsed.data.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const { data, error } = await supabase
    .from("items")
    .insert({ ...parsed.data, slug })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}

/**
 * PATCH /api/admin/items?id=<uuid>&kitchen_id=<uuid>
 * Update an item.
 */
export async function PATCH(request: NextRequest) {
  const itemId = request.nextUrl.searchParams.get("id");
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  if (!itemId || !kitchenId) {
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

  const parsed = parseOrError(itemUpdateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("items")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", itemId)
    .eq("kitchen_id", kitchenId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

/**
 * DELETE /api/admin/items?id=<uuid>&kitchen_id=<uuid>
 * Soft-delete an item.
 */
export async function DELETE(request: NextRequest) {
  const itemId = request.nextUrl.searchParams.get("id");
  const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

  if (!itemId || !kitchenId) {
    return NextResponse.json({ error: "Missing id or kitchen_id" }, { status: 400 });
  }

  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  const { error } = await supabase
    .from("items")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", itemId)
    .eq("kitchen_id", kitchenId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
