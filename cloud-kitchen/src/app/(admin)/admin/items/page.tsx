import { createServerSupabaseClient } from "@/lib/supabaseServer";
import { getCurrentUser, isPlatformAdmin } from "@/lib/auth";
import type { Kitchen, Category } from "@/lib/db";
import ItemsPageClient from "./ItemsPageClient";

export default async function ItemsPage() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  // Get accessible kitchens
  let kitchens: Kitchen[] = [];

  if (user && isPlatformAdmin(user)) {
    const { data } = await supabase
      .from("kitchens")
      .select("*")
      .is("deleted_at", null)
      .order("name");
    kitchens = (data as Kitchen[]) || [];
  } else if (user) {
    const { data: staffRecords } = await supabase
      .from("kitchen_staff")
      .select("kitchen_id")
      .eq("user_id", user.id);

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

  const firstKitchenId = kitchens[0]?.id;
  let categories: Category[] = [];

  if (firstKitchenId) {
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("kitchen_id", firstKitchenId)
      .order("position");
    categories = (data as Category[]) || [];
  }

  return (
    <ItemsPageClient
      kitchens={kitchens}
      initialCategories={categories}
      initialKitchenId={firstKitchenId || ""}
    />
  );
}
