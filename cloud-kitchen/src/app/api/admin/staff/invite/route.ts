import { NextRequest, NextResponse } from "next/server";
import { requireAdminOrManager, isErrorResponse } from "@/lib/rls-guards";
import { createServiceRoleClient } from "@/lib/supabaseServer";
import { staffInviteSchema, parseOrError } from "@/lib/validators";

/**
 * POST /api/admin/staff/invite
 *
 * Invites a user by email via Supabase magic link, then assigns them
 * as kitchen staff with the given role.
 *
 * Body: { kitchen_id, email, role }
 *
 * Auth: platform_admin OR kitchen_manager for the specified kitchen.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Validate input
    const parsed = parseOrError(staffInviteSchema, body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.errors },
        { status: 400 }
      );
    }

    const { kitchen_id, email, role } = parsed.data;

    // Auth check — must be platform_admin or kitchen manager
    const authResult = await requireAdminOrManager(kitchen_id);
    if (isErrorResponse(authResult)) {
      return authResult;
    }

    const supabase = createServiceRoleClient();

    // Check if user already exists in Supabase Auth
    const { data: existingUsers, error: listErr } =
      await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });

    if (listErr) {
      return NextResponse.json(
        { error: "Failed to lookup users" },
        { status: 500 }
      );
    }

    const existingUser = existingUsers.users.find(
      (u) => u.email?.toLowerCase() === email.toLowerCase()
    );

    let userId: string;

    if (existingUser) {
      userId = existingUser.id;

      // Check if already assigned to this kitchen
      const { data: existingStaff } = await supabase
        .from("kitchen_staff")
        .select("id")
        .eq("kitchen_id", kitchen_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (existingStaff) {
        return NextResponse.json(
          { error: "User is already a staff member of this kitchen" },
          { status: 409 }
        );
      }

      // User exists — just assign them as staff
      const { error: insertErr } = await supabase
        .from("kitchen_staff")
        .insert({
          kitchen_id,
          user_id: userId,
          role,
        });

      if (insertErr) {
        return NextResponse.json(
          { error: "Failed to assign staff: " + insertErr.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        message: `Existing user ${email} added as ${role}.`,
        invited: false,
        user_id: userId,
      });
    }

    // User does not exist — send invite via magic link
    const { data: inviteData, error: inviteErr } =
      await supabase.auth.admin.inviteUserByEmail(email, {
        data: {
          invited_for_kitchen: kitchen_id,
          invited_role: role,
        },
      });

    if (inviteErr) {
      return NextResponse.json(
        { error: "Failed to send invite: " + inviteErr.message },
        { status: 500 }
      );
    }

    userId = inviteData.user.id;

    // Insert kitchen_staff row so the user has a role when they accept the invite
    const { error: insertErr } = await supabase
      .from("kitchen_staff")
      .insert({
        kitchen_id,
        user_id: userId,
        role,
      });

    if (insertErr) {
      return NextResponse.json(
        { error: "Invite sent but staff assignment failed: " + insertErr.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: `Invitation sent to ${email}. They will be added as ${role} when they accept.`,
      invited: true,
      user_id: userId,
    });
  } catch (err) {
    console.error("Staff invite error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
