import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import type { Kitchen, Category, Item, ItemImage, ItemVariant, Addon } from "@/lib/db";
import MenuClient from "./MenuClient";

/** Always fetch fresh data — admin menu changes must reflect immediately */
export const dynamic = "force-dynamic";

type ItemWithRelations = Item & {
  item_images: ItemImage[];
  item_variants: ItemVariant[];
  item_addons: { addon_id: string; addons: Addon }[];
};

async function getPublicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Missing Supabase env vars");
  return createClient(url, key);
}

export default async function PublicMenuPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { table?: string };
}) {
  const supabase = await getPublicSupabase();

  const { data: kitchen, error: kitchenErr } = await supabase
    .from("kitchens")
    .select("*")
    .eq("slug", params.slug)
    .eq("status", "active")
    .is("deleted_at", null)
    .single();

  if (kitchenErr || !kitchen) {
    notFound();
  }

  const k = kitchen as Kitchen;

  const { data: categories } = await supabase
    .from("categories")
    .select("*")
    .eq("kitchen_id", k.id)
    .eq("is_active", true)
    .order("position");

  const cats = (categories as Category[]) || [];

  // Fetch items with images, variants, and addons
  const { data: items } = await supabase
    .from("items")
    .select("*, item_images(id, url, position), item_variants(id, name, price_delta_cents, is_default), item_addons(addon_id, addons(id, name, price_cents, is_active))")
    .eq("kitchen_id", k.id)
    .eq("is_available", true)
    .is("deleted_at", null)
    .order("name");

  const allItems = (items as ItemWithRelations[]) || [];

  // Serialize for client component
  const serializedItems = allItems.map((item) => ({
    ...item,
    item_variants: item.item_variants || [],
    item_addons: (item.item_addons || [])
      .filter((ia) => ia.addons && (ia.addons as Addon).is_active)
      .map((ia) => ({
        addon_id: ia.addon_id,
        addon_name: (ia.addons as Addon).name,
        price_cents: (ia.addons as Addon).price_cents,
      })),
  }));

  return (
    <MenuClient
      kitchen={k}
      categories={cats}
      items={serializedItems}
      tableLabel={searchParams.table || null}
    />
  );
}
