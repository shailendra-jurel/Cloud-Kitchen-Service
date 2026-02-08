import { redirect } from "next/navigation";
import { getCurrentUser, isPlatformAdmin } from "@/lib/auth";
import AdminNav from "@/components/layout/AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Only platform_admin or kitchen staff (any role) can access admin
  // For now, block plain "user" role with no kitchen staff record
  const isAdmin = isPlatformAdmin(user);

  if (!isAdmin) {
    // Check if they have any kitchen staff role
    const { createServerSupabaseClient } = await import("@/lib/supabaseServer");
    const supabase = await createServerSupabaseClient();
    const { data: staffRecord } = await supabase
      .from("kitchen_staff")
      .select("id")
      .eq("user_id", user.id)
      .limit(1)
      .single();

    if (!staffRecord) {
      redirect("/unauthorized");
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminNav user={user} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>
    </div>
  );
}
