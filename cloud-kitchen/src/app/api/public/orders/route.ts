import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient, createServerSupabaseClient } from "@/lib/supabaseServer";
import { orderCreateSchema, parseOrError } from "@/lib/validators";

/**
 * POST /api/public/orders
 * Place a new order. Requires authenticated user.
 * Server recomputes all totals from DB prices — never trusts client.
 */
export async function POST(request: NextRequest) {
  // 1. Check auth
  const userSupabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await userSupabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Login required to place order" }, { status: 401 });
  }

  // 2. Parse + validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = parseOrError(orderCreateSchema, body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 400 });
  }

  const { kitchen_id, table_label, customer_name, customer_phone, customer_address, customer_note, items: cartItems } = parsed.data;

  const supabase = createServiceRoleClient();

  // 3. Fetch kitchen (for tax_percent + phone)
  const { data: kitchen, error: kitchenErr } = await supabase
    .from("kitchens")
    .select("id, name, phone, tax_percent, slug")
    .eq("id", kitchen_id)
    .eq("status", "active")
    .single();

  if (kitchenErr || !kitchen) {
    return NextResponse.json({ error: "Kitchen not found or inactive" }, { status: 404 });
  }

  // 4. Fetch all referenced items from DB
  const itemIds = Array.from(new Set(cartItems.map((ci) => ci.item_id)));
  const { data: dbItems, error: itemsErr } = await supabase
    .from("items")
    .select("id, name, base_price_cents, kitchen_id, is_available")
    .in("id", itemIds)
    .eq("kitchen_id", kitchen_id)
    .is("deleted_at", null);

  if (itemsErr || !dbItems) {
    return NextResponse.json({ error: "Failed to fetch items" }, { status: 500 });
  }

  const itemMap = new Map(dbItems.map((i) => [i.id, i]));

  // 5. Fetch variants
  const variantIds = cartItems.map((ci) => ci.variant_id).filter(Boolean) as string[];
  let variantMap = new Map<string, { id: string; name: string; price_delta_cents: number }>();

  if (variantIds.length > 0) {
    const { data: dbVariants } = await supabase
      .from("item_variants")
      .select("id, name, price_delta_cents")
      .in("id", variantIds);
    if (dbVariants) {
      variantMap = new Map(dbVariants.map((v) => [v.id, v]));
    }
  }

  // 6. Fetch addons
  const allAddonIds = cartItems.flatMap((ci) => ci.addon_ids || []);
  let addonMap = new Map<string, { id: string; name: string; price_cents: number }>();

  if (allAddonIds.length > 0) {
    const { data: dbAddons } = await supabase
      .from("addons")
      .select("id, name, price_cents")
      .in("id", Array.from(new Set(allAddonIds)));
    if (dbAddons) {
      addonMap = new Map(dbAddons.map((a) => [a.id, a]));
    }
  }

  // 7. Compute totals server-side
  let subtotalCents = 0;
  const orderItemsToInsert: {
    item_id: string;
    item_name: string;
    variant_name: string | null;
    quantity: number;
    unit_price_cents: number;
    addons: unknown;
  }[] = [];

  const itemsSnapshot: unknown[] = [];

  for (const ci of cartItems) {
    const dbItem = itemMap.get(ci.item_id);
    if (!dbItem) {
      return NextResponse.json({ error: `Item ${ci.item_id} not found` }, { status: 400 });
    }
    if (!dbItem.is_available) {
      return NextResponse.json({ error: `Item "${dbItem.name}" is no longer available` }, { status: 400 });
    }

    let unitPrice = dbItem.base_price_cents;
    let variantName: string | null = null;

    if (ci.variant_id) {
      const variant = variantMap.get(ci.variant_id);
      if (variant) {
        unitPrice += variant.price_delta_cents;
        variantName = variant.name;
      }
    }

    const addonDetails: { name: string; price_cents: number }[] = [];
    if (ci.addon_ids) {
      for (const aid of ci.addon_ids) {
        const addon = addonMap.get(aid);
        if (addon) {
          unitPrice += addon.price_cents;
          addonDetails.push({ name: addon.name, price_cents: addon.price_cents });
        }
      }
    }

    const lineTotal = unitPrice * ci.quantity;
    subtotalCents += lineTotal;

    orderItemsToInsert.push({
      item_id: dbItem.id,
      item_name: dbItem.name,
      variant_name: variantName,
      quantity: ci.quantity,
      unit_price_cents: unitPrice,
      addons: addonDetails.length > 0 ? addonDetails : null,
    });

    itemsSnapshot.push({
      item_id: dbItem.id,
      item_name: dbItem.name,
      variant_name: variantName,
      quantity: ci.quantity,
      unit_price_cents: unitPrice,
      addons: addonDetails,
    });
  }

  const taxPercent = kitchen.tax_percent || 0;
  const taxCents = Math.round(subtotalCents * (taxPercent / 100));
  const totalCents = subtotalCents + taxCents;

  // 8. Update user profile with customer info
  await supabase
    .from("user_profiles")
    .update({
      display_name: customer_name,
      phone: customer_phone,
      metadata: {
        address: customer_address || "",
      },
    })
    .eq("id", user.id);

  // 9. Insert order
  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .insert({
      kitchen_id,
      user_id: user.id,
      status: "pending",
      payment_status: "pending",
      subtotal_cents: subtotalCents,
      tax_cents: taxCents,
      total_cents: totalCents,
      currency: "INR",
      items_snapshot: itemsSnapshot,
      customer_note: [
        customer_note || "",
        table_label ? `Table: ${table_label}` : "",
        customer_address ? `Address: ${customer_address}` : "",
        `Phone: ${customer_phone}`,
      ]
        .filter(Boolean)
        .join("\n"),
      source: "qr",
    })
    .select("id, order_number")
    .single();

  if (orderErr || !order) {
    return NextResponse.json({ error: orderErr?.message || "Failed to create order" }, { status: 500 });
  }

  // 10. Insert order_items
  const orderItemsWithOrderId = orderItemsToInsert.map((oi) => ({
    ...oi,
    order_id: order.id,
  }));

  await supabase.from("order_items").insert(orderItemsWithOrderId);

  // 11. Build WhatsApp notification link
  let whatsappUrl: string | null = null;
  if (kitchen.phone) {
    const cleanPhone = kitchen.phone.replace(/[^0-9]/g, "");
    const itemLines = orderItemsToInsert
      .map((oi) => {
        const addonsStr = oi.addons
          ? ` (${(oi.addons as { name: string }[]).map((a) => a.name).join(", ")})`
          : "";
        return `• ${oi.item_name}${oi.variant_name ? ` [${oi.variant_name}]` : ""}${addonsStr} x${oi.quantity} = ₹${((oi.unit_price_cents * oi.quantity) / 100).toFixed(0)}`;
      })
      .join("\n");

    const message = [
      `🔔 *New Order #${order.order_number}*`,
      `Kitchen: ${kitchen.name}`,
      table_label ? `Table: ${table_label}` : "",
      ``,
      itemLines,
      ``,
      `Subtotal: ₹${(subtotalCents / 100).toFixed(0)}`,
      taxCents > 0 ? `Tax: ₹${(taxCents / 100).toFixed(0)}` : "",
      `*Total: ₹${(totalCents / 100).toFixed(0)}*`,
      ``,
      `Customer: ${customer_name}`,
      `Phone: ${customer_phone}`,
      customer_address ? `Address: ${customer_address}` : "",
      customer_note ? `Note: ${customer_note}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }

  return NextResponse.json(
    {
      order_id: order.id,
      order_number: order.order_number,
      total_cents: totalCents,
      kitchen_phone: kitchen.phone,
      whatsapp_url: whatsappUrl,
    },
    { status: 201 }
  );
}
