import { createServerSupabaseClient } from "./supabaseServer";

export type UserProfile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  global_role: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type AuthUser = {
  id: string;
  email: string | null;
  profile: UserProfile;
};

/**
 * Get the current authenticated user + their profile.
 * Returns null if not logged in.
 * Use in: Server Components, Route Handlers.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    return null;
  }

  return {
    id: user.id,
    email: user.email ?? null,
    profile: profile as UserProfile,
  };
}

/**
 * Require authenticated user. Throws if not logged in.
 */
export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

/**
 * Check if user is platform admin.
 */
export function isPlatformAdmin(user: AuthUser): boolean {
  return user.profile.global_role === "platform_admin";
}

/**
 * Check if user has kitchen staff role via kitchen_staff table.
 * Returns the staff record or null.
 */
export async function getKitchenStaffRole(
  userId: string,
  kitchenId: string
): Promise<{ role: string; permissions: Record<string, unknown> } | null> {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("kitchen_staff")
    .select("role, permissions")
    .eq("kitchen_id", kitchenId)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    return null;
  }

  return data as { role: string; permissions: Record<string, unknown> };
}

/**
 * Check if user is a manager or owner of a kitchen.
 */
export async function isKitchenManager(
  userId: string,
  kitchenId: string
): Promise<boolean> {
  const staff = await getKitchenStaffRole(userId, kitchenId);
  if (!staff) return false;
  return ["owner", "manager"].includes(staff.role);
}
