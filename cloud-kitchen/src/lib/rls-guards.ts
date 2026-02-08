import { NextResponse } from "next/server";
import { requireAuth, isPlatformAdmin, isKitchenManager, type AuthUser } from "./auth";

/**
 * Guard for admin-only API routes.
 * Returns the authenticated user if they are platform_admin OR kitchen manager for given kitchen.
 * Returns a 401/403 NextResponse on failure.
 */
export async function requireAdminOrManager(
  kitchenId?: string
): Promise<AuthUser | NextResponse> {
  let user: AuthUser;

  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Platform admins can do anything
  if (isPlatformAdmin(user)) {
    return user;
  }

  // If kitchen-scoped, check kitchen manager role
  if (kitchenId) {
    const isManager = await isKitchenManager(user.id, kitchenId);
    if (isManager) {
      return user;
    }
  }

  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

/**
 * Guard for platform-admin-only API routes (e.g., creating kitchens).
 */
export async function requirePlatformAdmin(): Promise<AuthUser | NextResponse> {
  let user: AuthUser;

  try {
    user = await requireAuth();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isPlatformAdmin(user)) {
    return NextResponse.json({ error: "Forbidden — platform admin required" }, { status: 403 });
  }

  return user;
}

/**
 * Type guard to check if the result is a NextResponse (i.e., an error).
 */
export function isErrorResponse(
  result: AuthUser | NextResponse
): result is NextResponse {
  return result instanceof NextResponse;
}
