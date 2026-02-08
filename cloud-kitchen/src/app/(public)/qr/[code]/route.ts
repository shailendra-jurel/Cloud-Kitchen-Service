import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * GET /qr/[code]
 * Public QR redirect — looks up QR code, redirects to kitchen menu page.
 * No auth required. Uses anon key (public read via RLS).
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: { code: string } }
) {
  const { code } = params;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const { data: qr, error } = await supabase
    .from("qr_codes")
    .select("code, kitchen_id, table_label, meta, kitchens(slug)")
    .eq("code", code)
    .single();

  if (error || !qr) {
    return NextResponse.redirect(new URL("/?error=invalid_qr", appUrl));
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const qrAny = qr as any;
  const kitchenSlug = qrAny.kitchens?.slug ?? qrAny.kitchens?.[0]?.slug;

  if (!kitchenSlug) {
    return NextResponse.redirect(new URL("/?error=kitchen_not_found", appUrl));
  }

  // Redirect to public kitchen menu
  const tableParam = qr.table_label ? `?table=${encodeURIComponent(qr.table_label)}` : "";
  return NextResponse.redirect(new URL(`/k/${kitchenSlug}${tableParam}`, appUrl));
}
