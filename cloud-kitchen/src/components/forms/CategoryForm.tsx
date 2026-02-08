"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import type { Category } from "@/lib/db";

type Props = {
  kitchenId: string;
  category?: Category;
  onDone?: () => void;
};

export default function CategoryForm({ kitchenId, category, onDone }: Props) {
  const router = useRouter();
  const isEdit = !!category;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(category?.name || "");
  const [description, setDescription] = useState(category?.description || "");
  const [position, setPosition] = useState(category?.position ?? 0);
  const [isActive, setIsActive] = useState(category?.is_active ?? true);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const payload = isEdit
      ? { name, description: description || undefined, position, is_active: isActive }
      : { kitchen_id: kitchenId, name, description: description || undefined, position, is_active: isActive };

    const url = isEdit
      ? `/api/admin/categories?id=${category.id}&kitchen_id=${kitchenId}`
      : "/api/admin/categories";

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

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Input
        label="Category Name"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />

      <Input
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Position"
          type="number"
          min={0}
          value={position}
          onChange={(e) => setPosition(parseInt(e.target.value) || 0)}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Active
          </label>
          <select
            value={isActive ? "true" : "false"}
            onChange={(e) => setIsActive(e.target.value === "true")}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>
      </div>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex gap-3 pt-1">
        <Button type="submit" loading={loading}>
          {isEdit ? "Update" : "Create Category"}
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
