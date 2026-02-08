import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrManager, requirePlatformAdmin, isErrorResponse } from "@/lib/rls-guards";
import { createServiceRoleClient } from "@/lib/supabaseServer";
import { kitchenCreateSchema, kitchenUpdateSchema, parseOrError } from "@/lib/validators";

/**
 * GET /api/admin/kitchens
 * GET /api/admin/kitchens?action=list_staff&kitchen_id=<uuid>
 */
export async function GET(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action");

  // ─── List staff for a kitchen ─────────────────────
  if (action === "list_staff") {
    const kitchenId = request.nextUrl.searchParams.get("kitchen_id");
    if (!kitchenId) {
      return NextResponse.json({ error: "Missing kitchen_id" }, { status: 400 });
    }

    const guard = await requireAdminOrManager(kitchenId);
    if (isErrorResponse(guard)) return guard;

    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from("kitchen_staff")
      .select("id, kitchen_id, user_id, role, created_at, user_profiles(display_name, phone)")
      .eq("kitchen_id", kitchenId)
      .order("created_at");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  }

  // ─── List QR codes for a kitchen ────────────────────
  if (action === "list_qr") {
    const kitchenId = request.nextUrl.searchParams.get("kitchen_id");
    if (!kitchenId) {
      return NextResponse.json({ error: "Missing kitchen_id" }, { status: 400 });
    }

    const guard = await requireAdminOrManager(kitchenId);
    if (isErrorResponse(guard)) return guard;

    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from("qr_codes")
      .select("*")
      .eq("kitchen_id", kitchenId)
      .order("created_at");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  }

  // ─── Default: List kitchens ───────────────────────
  const guard = await requireAdminOrManager();
  if (isErrorResponse(guard)) return guard;

  const user = guard;
  const supabase = createServiceRoleClient();

  let query = supabase
    .from("kitchens")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (user.profile.global_role !== "platform_admin") {
    const { data: staffRecords } = await supabase
      .from("kitchen_staff")
      .select("kitchen_id")
      .eq("user_id", user.id);

    const kitchenIds = (staffRecords || []).map((s: { kitchen_id: string }) => s.kitchen_id);

    if (kitchenIds.length === 0) {
      return NextResponse.json({ data: [] });
    }

    query = query.in("id", kitchenIds);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

/**
 * POST /api/admin/kitchens
 * POST /api/admin/kitchens?action=assign_staff
 */
export async function POST(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // ─── Assign staff by email ────────────────────────
  if (action === "assign_staff") {
    const { kitchen_id, email, role } = body as {
      kitchen_id?: string;
      email?: string;
      role?: string;
    };

    if (!kitchen_id || !email || !role) {
      return NextResponse.json({ error: "Missing kitchen_id, email, or role" }, { status: 400 });
    }

    const validRoles = ["owner", "manager", "chef", "cashier", "viewer"];
    if (!validRoles.includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    const guard = await requireAdminOrManager(kitchen_id);
    if (isErrorResponse(guard)) return guard;

    const supabase = createServiceRoleClient();

    // Find user by email via admin API (service role required)
    const { data: authData, error: authErr } = await supabase.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });

    if (authErr) {
      return NextResponse.json({ error: "Failed to query users" }, { status: 500 });
    }

    const targetUser = authData.users.find(
      (u: { email?: string }) => u.email?.toLowerCase() === email.toLowerCase()
    );

    if (!targetUser) {
      return NextResponse.json({ error: "User not found with that email. They must sign up first." }, { status: 404 });
    }

    // Check if already assigned
    const { data: existing } = await supabase
      .from("kitchen_staff")
      .select("id")
      .eq("kitchen_id", kitchen_id)
      .eq("user_id", targetUser.id)
      .single();

    if (existing) {
      return NextResponse.json({ error: "User already assigned to this kitchen" }, { status: 409 });
    }

    const { data, error } = await supabase
      .from("kitchen_staff")
      .insert({
        kitchen_id,
        user_id: targetUser.id,
        role,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data }, { status: 201 });
  }

  // ─── Create QR code ────────────────────────────────
  if (action === "create_qr") {
    const { code, kitchen_id, table_label } = body as {
      code?: string;
      kitchen_id?: string;
      table_label?: string;
    };

    if (!code || !kitchen_id) {
      return NextResponse.json({ error: "Missing code or kitchen_id" }, { status: 400 });
    }

    const qrGuard = await requireAdminOrManager(kitchen_id);
    if (isErrorResponse(qrGuard)) return qrGuard;

    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from("qr_codes")
      .insert({
        code,
        kitchen_id,
        table_label: table_label || null,
      })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "QR code already exists" }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data }, { status: 201 });
  }

  // ─── Default: Create kitchen ──────────────────────
  const guard = await requirePlatformAdmin();
  if (isErrorResponse(guard)) return guard;

  const user = guard;

  const parsed = parseOrError(kitchenCreateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  const { data: existing } = await supabase
    .from("kitchens")
    .select("id")
    .eq("slug", parsed.data.slug)
    .single();

  if (existing) {
    return NextResponse.json({ error: "Slug already taken" }, { status: 409 });
  }

  const { data, error } = await supabase
    .from("kitchens")
    .insert({
      ...parsed.data,
      owner_id: user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("kitchen_staff").insert({
    kitchen_id: data.id,
    user_id: user.id,
    role: "owner",
  });

  return NextResponse.json({ data }, { status: 201 });
}

/**
 * PATCH /api/admin/kitchens?id=<uuid>
 * PATCH /api/admin/kitchens?action=update_staff_role
 */
export async function PATCH(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action");

  // ─── Update staff role ────────────────────────────
  if (action === "update_staff_role") {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const { staff_id, kitchen_id, role } = body as {
      staff_id?: string;
      kitchen_id?: string;
      role?: string;
    };

    if (!staff_id || !kitchen_id || !role) {
      return NextResponse.json({ error: "Missing staff_id, kitchen_id, or role" }, { status: 400 });
    }

    const guard = await requireAdminOrManager(kitchen_id);
    if (isErrorResponse(guard)) return guard;

    const supabase = createServiceRoleClient();

    const { data, error } = await supabase
      .from("kitchen_staff")
      .update({ role })
      .eq("id", staff_id)
      .eq("kitchen_id", kitchen_id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data });
  }

  // ─── Default: Update kitchen ──────────────────────
  const kitchenId = request.nextUrl.searchParams.get("id");
  if (!kitchenId) {
    return NextResponse.json({ error: "Missing kitchen id" }, { status: 400 });
  }

  const guard = await requireAdminOrManager(kitchenId);
  if (isErrorResponse(guard)) return guard;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseOrError(kitchenUpdateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  const { data, error } = await supabase
    .from("kitchens")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", kitchenId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ data });
}

/**
 * DELETE /api/admin/kitchens?id=<uuid>
 * DELETE /api/admin/kitchens?action=remove_staff&staff_id=<uuid>&kitchen_id=<uuid>
 */
export async function DELETE(request: NextRequest) {
  const action = request.nextUrl.searchParams.get("action");

  // ─── Remove staff ─────────────────────────────────
  if (action === "remove_staff") {
    const staffId = request.nextUrl.searchParams.get("staff_id");
    const kitchenId = request.nextUrl.searchParams.get("kitchen_id");

    if (!staffId || !kitchenId) {
      return NextResponse.json({ error: "Missing staff_id or kitchen_id" }, { status: 400 });
    }

    const guard = await requireAdminOrManager(kitchenId);
    if (isErrorResponse(guard)) return guard;

    const supabase = createServiceRoleClient();

    const { error } = await supabase
      .from("kitchen_staff")
      .delete()
      .eq("id", staffId)
      .eq("kitchen_id", kitchenId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  }

  // ─── Delete QR code ────────────────────────────────
  if (action === "delete_qr") {
    const code = request.nextUrl.searchParams.get("code");
    const qrKitchenId = request.nextUrl.searchParams.get("kitchen_id");

    if (!code || !qrKitchenId) {
      return NextResponse.json({ error: "Missing code or kitchen_id" }, { status: 400 });
    }

    const qrGuard = await requireAdminOrManager(qrKitchenId);
    if (isErrorResponse(qrGuard)) return qrGuard;

    const supabase = createServiceRoleClient();

    const { error } = await supabase
      .from("qr_codes")
      .delete()
      .eq("code", code)
      .eq("kitchen_id", qrKitchenId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  }

  // ─── Default: Soft-delete kitchen ─────────────────
  const kitchenId = request.nextUrl.searchParams.get("id");
  if (!kitchenId) {
    return NextResponse.json({ error: "Missing kitchen id" }, { status: 400 });
  }

  const guard = await requirePlatformAdmin();
  if (isErrorResponse(guard)) return guard;

  const supabase = createServiceRoleClient();

  const { error } = await supabase
    .from("kitchens")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", kitchenId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
