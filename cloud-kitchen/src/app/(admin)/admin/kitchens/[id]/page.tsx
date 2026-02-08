import { notFound } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabaseServer";
import KitchenForm from "@/components/forms/KitchenForm";
import KitchenDeleteButton from "@/components/forms/KitchenDeleteButton";
import QrManager from "@/components/forms/QrManager";
import AdminOrdersTable from "@/components/orders/AdminOrdersTable";
import type { Kitchen } from "@/lib/db";

export default async function KitchenDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("kitchens")
    .select("*")
    .eq("id", params.id)
    .is("deleted_at", null)
    .single();

  if (error || !data) {
    notFound();
  }

  const kitchen = data as Kitchen;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Edit: {kitchen.name}</h1>
        <KitchenDeleteButton kitchenId={kitchen.id} />
      </div>
      <KitchenForm kitchen={kitchen} />
      <QrManager
        kitchenId={kitchen.id}
        kitchenSlug={kitchen.slug}
        appUrl={appUrl}
      />
      <AdminOrdersTable kitchenId={kitchen.id} />
    </div>
  );
}
