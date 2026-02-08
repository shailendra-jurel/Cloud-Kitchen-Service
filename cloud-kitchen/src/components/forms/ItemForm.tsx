"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import type { Item, Category } from "@/lib/db";

type Props = {
  kitchenId: string;
  categories: Category[];
  item?: Item;
  onDone?: () => void;
};

export default function ItemForm({ kitchenId, categories, item, onDone }: Props) {
  const router = useRouter();
  const isEdit = !!item;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(item?.name || "");
  const [slug, setSlug] = useState(item?.slug || "");
  const [description, setDescription] = useState(item?.description || "");
  const [categoryId, setCategoryId] = useState(item?.category_id || "");
  const [basePriceCents, setBasePriceCents] = useState(item?.base_price_cents ?? 0);
  const [isVeg, setIsVeg] = useState<boolean | undefined>(item?.is_veg ?? undefined);
  const [isAvailable, setIsAvailable] = useState(item?.is_available ?? true);
  const [prepTimeMin, setPrepTimeMin] = useState(item?.prep_time_min ?? 0);

  function handleNameChange(val: string) {
    setName(val);
    if (!isEdit) {
      setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const payload = isEdit
      ? {
          name,
          slug,
          description: description || undefined,
          category_id: categoryId || undefined,
          base_price_cents: basePriceCents,
          is_veg: isVeg,
          is_available: isAvailable,
          prep_time_min: prepTimeMin || undefined,
        }
      : {
          kitchen_id: kitchenId,
          name,
          slug,
          description: description || undefined,
          category_id: categoryId || undefined,
          base_price_cents: basePriceCents,
          is_veg: isVeg,
          is_available: isAvailable,
          prep_time_min: prepTimeMin || undefined,
        };

    const url = isEdit
      ? `/api/admin/items?id=${item.id}&kitchen_id=${kitchenId}`
      : "/api/admin/items";

    try {
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "Something went wrong");
        setLoading(false);
        return;
      }

      if (onDone) {
        onDone();
      }
      router.refresh();
    } catch {
      setError("Network error");
      setLoading(false);
    }
  }

  // Convert cents to display rupees
  const displayPrice = (basePriceCents / 100).toFixed(2);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Item Name"
        required
        value={name}
        onChange={(e) => handleNameChange(e.target.value)}
      />

      <Input
        label="Slug"
        value={slug}
        onChange={(e) => setSlug(e.target.value)}
        placeholder="auto-generated"
      />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Category
        </label>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        >
          <option value="">— No category —</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Price (INR) — stored as paise
          </label>
          <input
            type="number"
            min={0}
            step={1}
            value={basePriceCents}
            onChange={(e) => setBasePriceCents(parseInt(e.target.value) || 0)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          />
          <p className="text-xs text-gray-400 mt-1">= ₹{displayPrice}</p>
        </div>

        <Input
          label="Prep Time (min)"
          type="number"
          min={0}
          value={prepTimeMin}
          onChange={(e) => setPrepTimeMin(parseInt(e.target.value) || 0)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Veg / Non-veg
          </label>
          <select
            value={isVeg === undefined ? "" : isVeg ? "true" : "false"}
            onChange={(e) => {
              if (e.target.value === "") setIsVeg(undefined);
              else setIsVeg(e.target.value === "true");
            }}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          >
            <option value="">Not specified</option>
            <option value="true">Veg</option>
            <option value="false">Non-veg</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Available
          </label>
          <select
            value={isAvailable ? "true" : "false"}
            onChange={(e) => setIsAvailable(e.target.value === "true")}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          >
            <option value="true">Available</option>
            <option value="false">Unavailable</option>
          </select>
        </div>
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex gap-3 pt-2">
        <Button type="submit" loading={loading}>
          {isEdit ? "Update Item" : "Create Item"}
        </Button>
        {onDone && (
          <Button type="button" variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
