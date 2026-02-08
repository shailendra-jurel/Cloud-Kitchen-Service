import { getCurrentUser, isPlatformAdmin } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabaseServer";

export default async function AdminDashboard() {
  const user = await getCurrentUser();
  const supabase = await createServerSupabaseClient();

  // Fetch summary counts
  const [kitchensRes, itemsRes, categoriesRes, ordersRes] = await Promise.all([
    supabase.from("kitchens").select("id", { count: "exact", head: true }),
    supabase.from("items").select("id", { count: "exact", head: true }),
    supabase.from("categories").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }),
  ]);

  const stats = [
    { label: "Kitchens", count: kitchensRes.count ?? 0 },
    { label: "Categories", count: categoriesRes.count ?? 0 },
    { label: "Items", count: itemsRes.count ?? 0 },
    { label: "Orders", count: ordersRes.count ?? 0 },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Dashboard</h1>
      <p className="text-gray-500 mb-6">
        Welcome back, {user?.profile.display_name || user?.email || "Admin"}
        {user && isPlatformAdmin(user) && (
          <span className="ml-2 text-xs bg-black text-white px-2 py-0.5 rounded">
            Platform Admin
          </span>
        )}
      </p>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-lg border border-gray-200 p-4"
          >
            <p className="text-sm text-gray-500">{stat.label}</p>
            <p className="text-2xl font-bold mt-1">{stat.count}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
