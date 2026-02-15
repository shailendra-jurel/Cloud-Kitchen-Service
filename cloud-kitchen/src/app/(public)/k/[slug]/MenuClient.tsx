"use client";

import { useState } from "react";
import { useCart } from "@/context/cart-context";
import type { Kitchen, Category, Item, ItemImage, ItemVariant } from "@/lib/db";

type SerializedAddon = {
  addon_id: string;
  addon_name: string;
  price_cents: number;
};

type SerializedItem = Item & {
  item_images: ItemImage[];
  item_variants: ItemVariant[];
  item_addons: SerializedAddon[];
};

type Props = {
  kitchen: Kitchen;
  categories: Category[];
  items: SerializedItem[];
  tableLabel: string | null;
};

function formatPrice(cents: number): string {
  return `₹${(cents / 100).toFixed(0)}`;
}

export default function MenuClient({ kitchen, categories, items, tableLabel }: Props) {
  const { cart, addItem, updateQty, removeItem, computeTotal, itemCount } = useCart();

  // Item selection modal state
  const [selectedItem, setSelectedItem] = useState<SerializedItem | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<ItemVariant | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<SerializedAddon[]>([]);

  // Group items by category
  const itemsByCategory = new Map<string | null, SerializedItem[]>();
  for (const item of items) {
    const key = item.category_id;
    if (!itemsByCategory.has(key)) {
      itemsByCategory.set(key, []);
    }
    itemsByCategory.get(key)!.push(item);
  }

  function handleAddClick(item: SerializedItem) {
    // If item has variants or addons, show modal
    if (item.item_variants.length > 0 || item.item_addons.length > 0) {
      setSelectedItem(item);
      const defaultVariant = item.item_variants.find((v) => v.is_default) || item.item_variants[0] || null;
      setSelectedVariant(defaultVariant);
      setSelectedAddons([]);
      return;
    }

    // Direct add
    addItem(kitchen.id, kitchen.slug, tableLabel, {
      item_id: item.id,
      item_name: item.name,
      base_price_cents: item.base_price_cents,
      variant_id: null,
      variant_name: null,
      variant_price_delta: 0,
      addons: [],
    });
  }

  function handleModalAdd() {
    if (!selectedItem) return;

    addItem(kitchen.id, kitchen.slug, tableLabel, {
      item_id: selectedItem.id,
      item_name: selectedItem.name,
      base_price_cents: selectedItem.base_price_cents,
      variant_id: selectedVariant?.id || null,
      variant_name: selectedVariant?.name || null,
      variant_price_delta: selectedVariant?.price_delta_cents || 0,
      addons: selectedAddons.map((a) => ({
        addon_id: a.addon_id,
        addon_name: a.addon_name,
        price_cents: a.price_cents,
      })),
    });

    setSelectedItem(null);
  }

  function toggleAddon(addon: SerializedAddon) {
    setSelectedAddons((prev) => {
      const exists = prev.find((a) => a.addon_id === addon.addon_id);
      if (exists) return prev.filter((a) => a.addon_id !== addon.addon_id);
      return [...prev, addon];
    });
  }

  // Get cart entries for a specific item
  function getItemCartEntries(itemId: string) {
    return cart.items.filter((i) => i.item_id === itemId);
  }

  // Get total cart qty for an item (across all variants/addons)
  function getItemCartQty(itemId: string): number {
    return getItemCartEntries(itemId).reduce((sum, i) => sum + i.quantity, 0);
  }

  // For simple items (no variants/addons), get the single cart key
  function getSimpleCartKey(item: SerializedItem): string | null {
    if (item.item_variants.length > 0 || item.item_addons.length > 0) return null;
    const entries = getItemCartEntries(item.id);
    return entries.length === 1 ? entries[0].cart_key : null;
  }

  const totalCount = itemCount();

  return (
    <div className="min-h-screen bg-white pb-24">
      {/* Header */}
      <header className="bg-gray-900 text-white px-4 py-6">
        <div className="max-w-lg mx-auto">
          <h1 className="text-2xl font-bold">{kitchen.name}</h1>
          {kitchen.description && (
            <p className="text-gray-300 text-sm mt-1">{kitchen.description}</p>
          )}
          {tableLabel && (
            <p className="text-gray-400 text-xs mt-2">Table: {tableLabel}</p>
          )}
        </div>
      </header>

      {/* Menu */}
      <main className="max-w-lg mx-auto px-4 py-6">
        {categories.length === 0 && items.length === 0 ? (
          <p className="text-gray-500 text-center py-12">
            Menu is being prepared. Check back soon!
          </p>
        ) : (
          <>
            {/* Category nav */}
            {categories.length > 1 && (
              <nav className="flex overflow-x-auto gap-2 mb-6 pb-2">
                {categories.map((cat) => (
                  <a
                    key={cat.id}
                    href={`#cat-${cat.id}`}
                    className="px-3 py-1.5 bg-gray-100 rounded-full text-sm font-medium text-gray-700 whitespace-nowrap hover:bg-gray-200 transition-colors"
                  >
                    {cat.name}
                  </a>
                ))}
              </nav>
            )}

            {/* Items by category */}
            {categories.map((cat) => {
              const catItems = itemsByCategory.get(cat.id) || [];
              if (catItems.length === 0) return null;

              return (
                <section key={cat.id} id={`cat-${cat.id}`} className="mb-8">
                  <h2 className="text-lg font-bold text-gray-900 mb-3 pb-1 border-b border-gray-200">
                    {cat.name}
                  </h2>
                  <div className="space-y-3">
                    {catItems.map((item) => (
                      <MenuItemCard
                        key={item.id}
                        item={item}
                        cartQty={getItemCartQty(item.id)}
                        simpleCartKey={getSimpleCartKey(item)}
                        onAdd={() => handleAddClick(item)}
                        onIncrement={(cartKey) => {
                          const entry = cart.items.find((i) => i.cart_key === cartKey);
                          if (entry) updateQty(cartKey, entry.quantity + 1);
                        }}
                        onDecrement={(cartKey) => {
                          const entry = cart.items.find((i) => i.cart_key === cartKey);
                          if (entry) {
                            if (entry.quantity <= 1) removeItem(cartKey);
                            else updateQty(cartKey, entry.quantity - 1);
                          }
                        }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}

            {/* Uncategorized */}
            {(itemsByCategory.get(null)?.length ?? 0) > 0 && (
              <section className="mb-8">
                <h2 className="text-lg font-bold text-gray-900 mb-3 pb-1 border-b border-gray-200">
                  Other
                </h2>
                <div className="space-y-3">
                  {itemsByCategory.get(null)!.map((item) => (
                    <MenuItemCard
                      key={item.id}
                      item={item}
                      cartQty={getItemCartQty(item.id)}
                      simpleCartKey={getSimpleCartKey(item)}
                      onAdd={() => handleAddClick(item)}
                      onIncrement={(cartKey) => {
                        const entry = cart.items.find((i) => i.cart_key === cartKey);
                        if (entry) updateQty(cartKey, entry.quantity + 1);
                      }}
                      onDecrement={(cartKey) => {
                        const entry = cart.items.find((i) => i.cart_key === cartKey);
                        if (entry) {
                          if (entry.quantity <= 1) removeItem(cartKey);
                          else updateQty(cartKey, entry.quantity - 1);
                        }
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Variant/Addon Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40">
          <div className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl p-5 max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-1">{selectedItem.name}</h3>
            <p className="text-sm text-gray-500 mb-4">{formatPrice(selectedItem.base_price_cents)}</p>

            {/* Variants */}
            {selectedItem.item_variants.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700 mb-2">Choose variant</p>
                <div className="space-y-2">
                  {selectedItem.item_variants.map((v) => (
                    <label
                      key={v.id}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                        selectedVariant?.id === v.id
                          ? "border-black bg-gray-50"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="variant"
                          checked={selectedVariant?.id === v.id}
                          onChange={() => setSelectedVariant(v)}
                          className="accent-black"
                        />
                        <span className="text-sm">{v.name}</span>
                      </div>
                      {v.price_delta_cents !== 0 && (
                        <span className="text-sm text-gray-500">
                          {v.price_delta_cents > 0 ? "+" : ""}
                          {formatPrice(v.price_delta_cents)}
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Addons */}
            {selectedItem.item_addons.length > 0 && (
              <div className="mb-4">
                <p className="text-sm font-medium text-gray-700 mb-2">Add extras</p>
                <div className="space-y-2">
                  {selectedItem.item_addons.map((a) => {
                    const isSelected = selectedAddons.some((sa) => sa.addon_id === a.addon_id);
                    return (
                      <label
                        key={a.addon_id}
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                          isSelected ? "border-black bg-gray-50" : "border-gray-200"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleAddon(a)}
                            className="accent-black"
                          />
                          <span className="text-sm">{a.addon_name}</span>
                        </div>
                        <span className="text-sm text-gray-500">
                          +{formatPrice(a.price_cents)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-4">
              <button
                onClick={handleModalAdd}
                className="flex-1 py-2.5 bg-black text-white rounded-lg font-medium text-sm hover:bg-gray-800 transition-colors"
              >
                Add to Cart
              </button>
              <button
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Cart Bar */}
      {totalCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200 px-4 py-3 safe-area-bottom">
          <div className="max-w-lg mx-auto flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">
                {totalCount} item{totalCount !== 1 ? "s" : ""}
              </p>
              <p className="text-lg font-bold">{formatPrice(computeTotal())}</p>
            </div>
            <a
              href={`/k/${kitchen.slug}/checkout${tableLabel ? `?table=${encodeURIComponent(tableLabel)}` : ""}`}
              className="px-6 py-2.5 bg-black text-white rounded-lg font-medium text-sm hover:bg-gray-800 transition-colors"
            >
              View Cart & Checkout
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Menu Item Card ───────────────────────────────────────────────────

function MenuItemCard({
  item,
  cartQty,
  simpleCartKey,
  onAdd,
  onIncrement,
  onDecrement,
}: {
  item: SerializedItem;
  cartQty: number;
  /** Non-null when item has no variants/addons and is in the cart with exactly one entry */
  simpleCartKey: string | null;
  onAdd: () => void;
  onIncrement: (cartKey: string) => void;
  onDecrement: (cartKey: string) => void;
}) {
  const image = item.item_images?.sort((a, b) => a.position - b.position)[0];

  // Simple item already in cart → show inline [-] qty [+]
  const isSimple = item.item_variants.length === 0 && item.item_addons.length === 0;
  const showInlineControls = isSimple && cartQty > 0 && simpleCartKey;

  return (
    <div className="flex gap-3 p-3 rounded-lg border border-gray-100 hover:border-gray-200 transition-colors">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          {item.is_veg === true && (
            <span className="w-4 h-4 border-2 border-green-600 rounded-sm flex items-center justify-center flex-shrink-0">
              <span className="w-1.5 h-1.5 bg-green-600 rounded-full" />
            </span>
          )}
          {item.is_veg === false && (
            <span className="w-4 h-4 border-2 border-red-600 rounded-sm flex items-center justify-center flex-shrink-0">
              <span className="w-1.5 h-1.5 bg-red-600 rounded-full" />
            </span>
          )}
          <h3 className="font-semibold text-gray-900 truncate">{item.name}</h3>
        </div>
        {item.description && (
          <p className="text-sm text-gray-500 mt-1 line-clamp-2">{item.description}</p>
        )}
        <div className="flex items-center justify-between mt-2">
          <p className="font-bold text-gray-900">{formatPrice(item.base_price_cents)}</p>

          {showInlineControls ? (
            /* Inline quantity controls for simple items already in cart */
            <div className="flex items-center gap-0 border-2 border-black rounded-lg overflow-hidden">
              <button
                onClick={() => onDecrement(simpleCartKey)}
                className="w-8 h-8 flex items-center justify-center text-sm font-bold bg-white text-black hover:bg-gray-100 transition-colors"
              >
                −
              </button>
              <span className="w-8 h-8 flex items-center justify-center text-sm font-bold bg-black text-white">
                {cartQty}
              </span>
              <button
                onClick={() => onIncrement(simpleCartKey)}
                className="w-8 h-8 flex items-center justify-center text-sm font-bold bg-white text-black hover:bg-gray-100 transition-colors"
              >
                +
              </button>
            </div>
          ) : (
            /* ADD button — for items not in cart, or items with variants/addons */
            <button
              onClick={onAdd}
              className="px-4 py-1.5 bg-white border-2 border-black text-black rounded-lg text-sm font-semibold hover:bg-black hover:text-white transition-colors relative"
            >
              ADD
              {cartQty > 0 && (
                <span className="absolute -top-2 -right-2 w-5 h-5 bg-black text-white text-xs rounded-full flex items-center justify-center">
                  {cartQty}
                </span>
              )}
            </button>
          )}
        </div>
        {item.prep_time_min ? (
          <p className="text-xs text-gray-400 mt-0.5">{item.prep_time_min} min</p>
        ) : null}
      </div>
      {image && (
        <img
          src={image.url}
          alt={item.name}
          className="w-24 h-24 rounded-lg object-cover flex-shrink-0"
        />
      )}
    </div>
  );
}
