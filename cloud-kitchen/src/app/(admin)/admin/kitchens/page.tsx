import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabaseServer";
import { getCurrentUser, isPlatformAdmin } from "@/lib/auth";
import StatusBadge from "@/components/ui/StatusBadge";
import EmptyState from "@/components/ui/EmptyState";
import type { Kitchen } from "@/lib/db";

export default async function KitchensPage() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  let kitchens: Kitchen[] = [];

  if (user && isPlatformAdmin(user)) {
    const { data } = await supabase
      .from("kitchens")
      .select("*")
      .is("deleted_at", null)
      .order("created_at", { ascending: false });
    kitchens = (data as Kitchen[]) || [];
  } else if (user) {
    // Get kitchens user is staff of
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
        .order("created_at", { ascending: false });
      kitchens = (data as Kitchen[]) || [];
    }
  }

  const isAdmin = user ? isPlatformAdmin(user) : false;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Kitchens</h1>
        {isAdmin && (
          <Link
            href="/admin/kitchens/new"
            className="px-4 py-2 bg-black text-white rounded-md text-sm font-medium hover:bg-gray-800 transition-colors"
          >
            + New Kitchen
          </Link>
        )}
      </div>

      {kitchens.length === 0 ? (
        <EmptyState
          title="No kitchens yet"
          description="Create your first kitchen to get started."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kitchens.map((kitchen) => (
            <Link
              key={kitchen.id}
              href={`/admin/kitchens/${kitchen.id}`}
              className="bg-white border border-gray-200 rounded-lg p-4 hover:border-gray-400 transition-colors"
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-gray-900">{kitchen.name}</h3>
                <StatusBadge status={kitchen.status} />
              </div>
              <p className="text-sm text-gray-500 mb-1">/{kitchen.slug}</p>
              {kitchen.description && (
                <p className="text-sm text-gray-600 line-clamp-2">
                  {kitchen.description}
                </p>
              )}
              <p className="text-xs text-gray-400 mt-2">
                {(kitchen.address as Record<string, string>)?.city || "—"}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
