"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

// ── Types ────────────────────────────────────────────────────────────

export type CartAddon = {
  addon_id: string;
  addon_name: string;
  price_cents: number;
};

export type CartItem = {
  /** Unique cart key: item_id + variant_id + sorted addon ids */
  cart_key: string;
  item_id: string;
  item_name: string;
  base_price_cents: number;
  variant_id: string | null;
  variant_name: string | null;
  variant_price_delta: number;
  addons: CartAddon[];
  quantity: number;
};

type CartState = {
  kitchen_id: string | null;
  kitchen_slug: string | null;
  table_label: string | null;
  items: CartItem[];
};

type CartContextType = {
  cart: CartState;
  addItem: (kitchenId: string, kitchenSlug: string, tableLabel: string | null, item: Omit<CartItem, "cart_key" | "quantity">) => void;
  removeItem: (cartKey: string) => void;
  updateQty: (cartKey: string, quantity: number) => void;
  clearCart: () => void;
  computeTotal: () => number;
  itemCount: () => number;
};

// ── Helpers ──────────────────────────────────────────────────────────

const STORAGE_KEY = "ck_cart";

function makeCartKey(
  itemId: string,
  variantId: string | null,
  addons: CartAddon[]
): string {
  const addonIds = addons
    .map((a) => a.addon_id)
    .sort()
    .join(",");
  return `${itemId}|${variantId || ""}|${addonIds}`;
}

function emptyCart(): CartState {
  return { kitchen_id: null, kitchen_slug: null, table_label: null, items: [] };
}

function loadCart(): CartState {
  if (typeof window === "undefined") return emptyCart();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyCart();
    return JSON.parse(raw) as CartState;
  } catch {
    return emptyCart();
  }
}

function saveCart(cart: CartState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // storage full or unavailable
  }
}

// ── Context ──────────────────────────────────────────────────────────

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>(emptyCart);

  // Load from localStorage on mount
  useEffect(() => {
    setCart(loadCart());
  }, []);

  // Persist on every change (skip initial empty)
  useEffect(() => {
    if (cart.kitchen_id !== null || cart.items.length > 0) {
      saveCart(cart);
    }
  }, [cart]);

  const addItem = useCallback(
    (
      kitchenId: string,
      kitchenSlug: string,
      tableLabel: string | null,
      item: Omit<CartItem, "cart_key" | "quantity">
    ) => {
      setCart((prev) => {
        // If switching kitchen, clear cart
        if (prev.kitchen_id && prev.kitchen_id !== kitchenId) {
          const cartKey = makeCartKey(item.item_id, item.variant_id, item.addons);
          return {
            kitchen_id: kitchenId,
            kitchen_slug: kitchenSlug,
            table_label: tableLabel,
            items: [{ ...item, cart_key: cartKey, quantity: 1 }],
          };
        }

        const cartKey = makeCartKey(item.item_id, item.variant_id, item.addons);
        const existing = prev.items.find((i) => i.cart_key === cartKey);

        if (existing) {
          return {
            ...prev,
            kitchen_id: kitchenId,
            kitchen_slug: kitchenSlug,
            table_label: tableLabel,
            items: prev.items.map((i) =>
              i.cart_key === cartKey ? { ...i, quantity: i.quantity + 1 } : i
            ),
          };
        }

        return {
          ...prev,
          kitchen_id: kitchenId,
          kitchen_slug: kitchenSlug,
          table_label: tableLabel,
          items: [...prev.items, { ...item, cart_key: cartKey, quantity: 1 }],
        };
      });
    },
    []
  );

  const removeItem = useCallback((cartKey: string) => {
    setCart((prev) => {
      const items = prev.items.filter((i) => i.cart_key !== cartKey);
      if (items.length === 0) return emptyCart();
      return { ...prev, items };
    });
  }, []);

  const updateQty = useCallback((cartKey: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        const items = prev.items.filter((i) => i.cart_key !== cartKey);
        if (items.length === 0) return emptyCart();
        return { ...prev, items };
      }
      return {
        ...prev,
        items: prev.items.map((i) =>
          i.cart_key === cartKey ? { ...i, quantity } : i
        ),
      };
    });
  }, []);

  const clearCart = useCallback(() => {
    setCart(emptyCart());
    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const computeTotal = useCallback(() => {
    return cart.items.reduce((total, item) => {
      const itemPrice =
        item.base_price_cents +
        item.variant_price_delta +
        item.addons.reduce((sum, a) => sum + a.price_cents, 0);
      return total + itemPrice * item.quantity;
    }, 0);
  }, [cart.items]);

  const itemCount = useCallback(() => {
    return cart.items.reduce((sum, i) => sum + i.quantity, 0);
  }, [cart.items]);

  return (
    <CartContext.Provider
      value={{ cart, addItem, removeItem, updateQty, clearCart, computeTotal, itemCount }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextType {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within <CartProvider>");
  }
  return ctx;
}
