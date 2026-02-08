"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import ItemForm from "@/components/forms/ItemForm";
import type { Kitchen, Category, Item } from "@/lib/db";

type ItemWithRelations = Item & {
  categories: { name: string } | null;
  item_images: { id: string; url: string; position: number }[];
};

type Props = {
  kitchens: Kitchen[];
  initialCategories: Category[];
  initialKitchenId: string;
};

export default function ItemsPageClient({
  kitchens,
  initialCategories,
  initialKitchenId,
}: Props) {
  const router = useRouter();
  const [selectedKitchen, setSelectedKitchen] = useState(initialKitchenId);
  const [categories, setCategories] = useState(initialCategories);
  const [items, setItems] = useState<ItemWithRelations[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);

  const fetchItems = useCallback(async (kitchenId: string) => {
    setLoadingItems(true);
    try {
      const res = await fetch(`/api/admin/items?kitchen_id=${kitchenId}`);
      const json = await res.json();
      setItems(json.data || []);
    } catch {
      setItems([]);
    }
    setLoadingItems(false);
  }, []);

  const fetchCategories = useCallback(async (kitchenId: string) => {
    try {
      const res = await fetch(`/api/admin/categories?kitchen_id=${kitchenId}`);
      const json = await res.json();
      setCategories(json.data || []);
    } catch {
      setCategories([]);
    }
  }, []);

  useEffect(() => {
    if (selectedKitchen) {
      fetchItems(selectedKitchen);
    }
  }, [selectedKitchen, fetchItems]);

  function handleKitchenChange(kitchenId: string) {
    setSelectedKitchen(kitchenId);
    setShowForm(false);
    setEditingItem(null);
    fetchCategories(kitchenId);
  }

  async function handleDelete(itemId: string) {
    if (!confirm("Delete this item?")) return;

    const res = await fetch(
      `/api/admin/items?id=${itemId}&kitchen_id=${selectedKitchen}`,
      { method: "DELETE" }
    );

    if (res.ok) {
      fetchItems(selectedKitchen);
    } else {
      alert("Failed to delete");
    }
  }

  function handleFormDone() {
    setShowForm(false);
    setEditingItem(null);
    fetchItems(selectedKitchen);
    router.refresh();
  }

  function formatPrice(cents: number): string {
    return `₹${(cents / 100).toFixed(2)}`;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Items</h1>
      </div>

      {/* Kitchen selector */}
      {kitchens.length > 1 && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Kitchen</label>
          <select
            value={selectedKitchen}
            onChange={(e) => handleKitchenChange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          >
            {kitchens.map((k) => (
              <option key={k.id} value={k.id}>{k.name}</option>
            ))}
          </select>
        </div>
      )}

      {kitchens.length === 0 ? (
        <EmptyState title="No kitchens" description="Create a kitchen first." />
      ) : (
        <>
          {/* Form */}
          {(showForm || editingItem) && (
            <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 max-w-xl">
              <h2 className="text-lg font-semibold mb-3">
                {editingItem ? "Edit Item" : "New Item"}
              </h2>
              <ItemForm
                kitchenId={selectedKitchen}
                categories={categories}
                item={editingItem || undefined}
                onDone={handleFormDone}
              />
            </div>
          )}

          {!showForm && !editingItem && (
            <Button className="mb-4" onClick={() => setShowForm(true)}>
              + New Item
            </Button>
          )}

          {/* Items list */}
          {loadingItems ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : items.length === 0 ? (
            <EmptyState title="No items yet" description="Add your first menu item." />
          ) : (
            <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
              {/* Header */}
              <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-4 py-2 bg-gray-50 text-xs font-medium text-gray-500 uppercase">
                <div className="col-span-4">Name</div>
                <div className="col-span-2">Category</div>
                <div className="col-span-1">Price</div>
                <div className="col-span-1">Type</div>
                <div className="col-span-1">Status</div>
                <div className="col-span-3 text-right">Actions</div>
              </div>

              {/* Rows */}
              <div className="divide-y divide-gray-100">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 py-3 sm:grid sm:grid-cols-12 gap-2 items-center"
                  >
                    <div className="col-span-4 flex items-center gap-3">
                      {item.item_images?.[0] && (
                        <img
                          src={item.item_images[0].url}
                          alt=""
                          className="w-10 h-10 rounded object-cover flex-shrink-0"
                        />
                      )}
                      <div>
                        <p className="font-medium text-gray-900">{item.name}</p>
                        {item.description && (
                          <p className="text-xs text-gray-500 line-clamp-1">{item.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="col-span-2 text-sm text-gray-600">
                      {item.categories?.name || "—"}
                    </div>
                    <div className="col-span-1 text-sm font-medium">
                      {formatPrice(item.base_price_cents)}
                    </div>
                    <div className="col-span-1">
                      {item.is_veg === true && (
                        <span className="inline-block w-4 h-4 border-2 border-green-600 rounded-sm flex items-center justify-center">
                          <span className="w-2 h-2 bg-green-600 rounded-full"></span>
                        </span>
                      )}
                      {item.is_veg === false && (
                        <span className="inline-block w-4 h-4 border-2 border-red-600 rounded-sm flex items-center justify-center">
                          <span className="w-2 h-2 bg-red-600 rounded-full"></span>
                        </span>
                      )}
                    </div>
                    <div className="col-span-1">
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded ${
                          item.is_available
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {item.is_available ? "On" : "Off"}
                      </span>
                    </div>
                    <div className="col-span-3 flex justify-end gap-2 mt-2 sm:mt-0">
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setShowForm(false);
                          setEditingItem(item);
                        }}
                      >
                        Edit
                      </Button>
                      <Button variant="ghost" onClick={() => handleDelete(item.id)}>
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
