"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import CategoryForm from "@/components/forms/CategoryForm";
import type { Kitchen, Category } from "@/lib/db";

type Props = {
  kitchens: Kitchen[];
  initialCategories: Category[];
  initialKitchenId: string;
};

export default function CategoryPageClient({
  kitchens,
  initialCategories,
  initialKitchenId,
}: Props) {
  const router = useRouter();
  const [selectedKitchen, setSelectedKitchen] = useState(initialKitchenId);
  const [categories, setCategories] = useState(initialCategories);
  const [showForm, setShowForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [loadingCategories, setLoadingCategories] = useState(false);

  const fetchCategories = useCallback(async (kitchenId: string) => {
    setLoadingCategories(true);
    try {
      const res = await fetch(`/api/admin/categories?kitchen_id=${kitchenId}`);
      const json = await res.json();
      setCategories(json.data || []);
    } catch {
      setCategories([]);
    }
    setLoadingCategories(false);
  }, []);

  function handleKitchenChange(kitchenId: string) {
    setSelectedKitchen(kitchenId);
    setShowForm(false);
    setEditingCategory(null);
    fetchCategories(kitchenId);
  }

  async function handleDelete(categoryId: string) {
    if (!confirm("Delete this category? Items in it will become uncategorized.")) return;

    const res = await fetch(
      `/api/admin/categories?id=${categoryId}&kitchen_id=${selectedKitchen}`,
      { method: "DELETE" }
    );

    if (res.ok) {
      fetchCategories(selectedKitchen);
    } else {
      alert("Failed to delete");
    }
  }

  function handleFormDone() {
    setShowForm(false);
    setEditingCategory(null);
    fetchCategories(selectedKitchen);
    router.refresh();
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Categories</h1>
      </div>

      {/* Kitchen selector */}
      {kitchens.length > 1 && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Kitchen
          </label>
          <select
            value={selectedKitchen}
            onChange={(e) => handleKitchenChange(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          >
            {kitchens.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {kitchens.length === 0 ? (
        <EmptyState
          title="No kitchens"
          description="Create a kitchen first before adding categories."
        />
      ) : (
        <>
          {/* Add / Edit form */}
          {(showForm || editingCategory) && (
            <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 max-w-xl">
              <h2 className="text-lg font-semibold mb-3">
                {editingCategory ? "Edit Category" : "New Category"}
              </h2>
              <CategoryForm
                kitchenId={selectedKitchen}
                category={editingCategory || undefined}
                onDone={handleFormDone}
              />
            </div>
          )}

          {!showForm && !editingCategory && (
            <Button
              className="mb-4"
              onClick={() => setShowForm(true)}
            >
              + New Category
            </Button>
          )}

          {/* Category list */}
          {loadingCategories ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : categories.length === 0 ? (
            <EmptyState
              title="No categories yet"
              description="Add your first menu category."
            />
          ) : (
            <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-gray-900">{cat.name}</p>
                    {cat.description && (
                      <p className="text-sm text-gray-500">{cat.description}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-0.5">
                      Position: {cat.position} &middot;{" "}
                      {cat.is_active ? "Active" : "Inactive"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setShowForm(false);
                        setEditingCategory(cat);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(cat.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
