"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/cart-context";
import { createClient } from "@/lib/supabaseClient";

function formatPrice(cents: number): string {
  return `₹${(cents / 100).toFixed(0)}`;
}

const CHECKOUT_DRAFT_KEY = "ck_checkout_draft";

type CheckoutDraft = {
  name: string;
  phone: string;
  address: string;
  note: string;
};

function loadDraft(): CheckoutDraft {
  if (typeof window === "undefined") return { name: "", phone: "", address: "", note: "" };
  try {
    const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return { name: "", phone: "", address: "", note: "" };
    return JSON.parse(raw) as CheckoutDraft;
  } catch {
    return { name: "", phone: "", address: "", note: "" };
  }
}

function saveDraft(draft: CheckoutDraft) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* storage full or unavailable */
  }
}

function clearDraft() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CHECKOUT_DRAFT_KEY);
}

export default function CheckoutSheet({ kitchenSlug }: { kitchenSlug: string }) {
  const { cart, updateQty, removeItem, computeTotal, clearCart } = useCart();
  const router = useRouter();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  // ── Restore draft + prefill from user profile on mount ──
  useEffect(() => {
    const draft = loadDraft();
    const supabase = createClient();

    // First try to prefill from user profile, then fall back to localStorage draft
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (user) {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("display_name, phone")
          .eq("id", user.id)
          .single();

        if (profile) {
          // Profile data takes priority, but only if fields are non-empty
          setName(profile.display_name || draft.name || "");
          setPhone(profile.phone || draft.phone || "");
        } else {
          setName(draft.name);
          setPhone(draft.phone);
        }
      } else {
        // Not logged in — restore from draft
        setName(draft.name);
        setPhone(draft.phone);
      }

      // Address and note always come from draft (not in profile)
      setAddress(draft.address);
      setNote(draft.note);
      setProfileLoaded(true);
    });
  }, []);

  // ── Persist draft on every field change (debounced after profile loads) ──
  const persistDraft = useCallback(() => {
    if (!profileLoaded) return;
    saveDraft({ name, phone, address, note });
  }, [name, phone, address, note, profileLoaded]);

  useEffect(() => {
    persistDraft();
  }, [persistDraft]);

  async function handlePlaceOrder() {
    if (!name.trim() || !phone.trim()) {
      setError("Name and phone are required");
      return;
    }

    setError(null);
    setCheckingAuth(true);

    // Check if logged in
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      // Redirect to login, then come back
      const returnUrl = `/k/${kitchenSlug}/checkout${cart.table_label ? `?table=${encodeURIComponent(cart.table_label)}` : ""}`;
      router.push(`/login?next=${encodeURIComponent(returnUrl)}`);
      return;
    }

    setCheckingAuth(false);
    setLoading(true);

    try {
      const payload = {
        kitchen_id: cart.kitchen_id,
        table_label: cart.table_label || undefined,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        customer_address: address.trim() || undefined,
        customer_note: note.trim() || undefined,
        items: cart.items.map((item) => ({
          item_id: item.item_id,
          variant_id: item.variant_id || undefined,
          addon_ids: item.addons.length > 0 ? item.addons.map((a) => a.addon_id) : undefined,
          quantity: item.quantity,
        })),
      };

      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          const returnUrl = `/k/${kitchenSlug}/checkout${cart.table_label ? `?table=${encodeURIComponent(cart.table_label)}` : ""}`;
          router.push(`/login?next=${encodeURIComponent(returnUrl)}`);
          return;
        }
        setError(json.error || "Failed to place order");
        setLoading(false);
        return;
      }

      // Success — open WhatsApp if available
      if (json.whatsapp_url) {
        window.open(json.whatsapp_url, "_blank");
      }

      // Clear cart + checkout draft and show confirmation
      clearCart();
      clearDraft();
      router.push(`/k/${kitchenSlug}/order-success?order=${json.order_number}&total=${json.total_cents}`);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  const total = computeTotal();

  if (cart.items.length === 0) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
        <h2 className="text-xl font-bold mb-2">Cart is empty</h2>
        <p className="text-gray-500 mb-4">Add items from the menu first.</p>
        <a
          href={`/k/${kitchenSlug}`}
          className="px-6 py-2.5 bg-black text-white rounded-lg font-medium text-sm"
        >
          Back to Menu
        </a>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-4 sticky top-0 z-10">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <h1 className="text-lg font-bold">Checkout</h1>
          <a href={`/k/${kitchenSlug}`} className="text-sm text-gray-500 hover:text-gray-700">
            ← Back to Menu
          </a>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Cart items */}
        <section className="bg-white rounded-lg border border-gray-200 p-4">
          <h2 className="font-semibold mb-3">Your Order</h2>
          <div className="space-y-3">
            {cart.items.map((item) => {
              const unitPrice =
                item.base_price_cents +
                item.variant_price_delta +
                item.addons.reduce((s, a) => s + a.price_cents, 0);

              return (
                <div key={item.cart_key} className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-gray-900">{item.item_name}</p>
                    {item.variant_name && (
                      <p className="text-xs text-gray-500">{item.variant_name}</p>
                    )}
                    {item.addons.length > 0 && (
                      <p className="text-xs text-gray-400">
                        + {item.addons.map((a) => a.addon_name).join(", ")}
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-0.5">
                      {formatPrice(unitPrice)} each
                    </p>
                  </div>

                  {/* Qty controls */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        item.quantity === 1
                          ? removeItem(item.cart_key)
                          : updateQty(item.cart_key, item.quantity - 1)
                      }
                      className="w-7 h-7 flex items-center justify-center border border-gray-300 rounded text-sm font-bold"
                    >
                      −
                    </button>
                    <span className="text-sm font-medium w-5 text-center">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQty(item.cart_key, item.quantity + 1)}
                      className="w-7 h-7 flex items-center justify-center border border-gray-300 rounded text-sm font-bold"
                    >
                      +
                    </button>
                  </div>

                  <p className="text-sm font-semibold w-16 text-right">
                    {formatPrice(unitPrice * item.quantity)}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="border-t border-gray-100 mt-4 pt-3 flex justify-between">
            <span className="font-bold">Total</span>
            <span className="font-bold text-lg">{formatPrice(total)}</span>
          </div>
        </section>

        {/* Customer details */}
        <section className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
          <h2 className="font-semibold">Your Details</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              placeholder="Your name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Phone *</label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              placeholder="+91 9876543210"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              placeholder="Delivery address (optional)"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Note</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              placeholder="Special instructions..."
            />
          </div>
        </section>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-md p-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Place order */}
        <button
          onClick={handlePlaceOrder}
          disabled={loading || checkingAuth}
          className="w-full py-3 bg-black text-white rounded-lg font-semibold text-sm hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {checkingAuth
            ? "Checking login..."
            : loading
            ? "Placing order..."
            : `Place Order — ${formatPrice(total)} (COD)`}
        </button>

        <p className="text-xs text-gray-400 text-center">
          Payment: Cash on Delivery
        </p>
      </div>
    </div>
  );
}
