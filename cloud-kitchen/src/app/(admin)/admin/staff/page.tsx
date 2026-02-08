import { createServerSupabaseClient } from "@/lib/supabaseServer";
import { getCurrentUser, isPlatformAdmin } from "@/lib/auth";
import type { Kitchen } from "@/lib/db";
import StaffPageClient from "./StaffPageClient";

export default async function StaffPage() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  let kitchens: Kitchen[] = [];

  if (user && isPlatformAdmin(user)) {
    const { data } = await supabase
      .from("kitchens")
      .select("*")
      .is("deleted_at", null)
      .order("name");
    kitchens = (data as Kitchen[]) || [];
  } else if (user) {
    // Only show kitchens where user is manager/owner
    const { data: staffRecords } = await supabase
      .from("kitchen_staff")
      .select("kitchen_id, role")
      .eq("user_id", user.id)
      .in("role", ["owner", "manager"]);

    const ids = (staffRecords || []).map((s: { kitchen_id: string }) => s.kitchen_id);

    if (ids.length > 0) {
      const { data } = await supabase
        .from("kitchens")
        .select("*")
        .in("id", ids)
        .is("deleted_at", null)
        .order("name");
      kitchens = (data as Kitchen[]) || [];
    }
  }

  return <StaffPageClient kitchens={kitchens} />;
}
