"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import type { Kitchen } from "@/lib/db";

type KitchenFormProps = {
  kitchen?: Kitchen;
};

export default function KitchenForm({ kitchen }: KitchenFormProps) {
  const router = useRouter();
  const isEdit = !!kitchen;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const [name, setName] = useState(kitchen?.name || "");
  const [slug, setSlug] = useState(kitchen?.slug || "");
  const [description, setDescription] = useState(kitchen?.description || "");
  const [phone, setPhone] = useState(kitchen?.phone || "");
  const [email, setEmail] = useState(kitchen?.email || "");
  const [city, setCity] = useState(
    (kitchen?.address as Record<string, string>)?.city || ""
  );
  const [line1, setLine1] = useState(
    (kitchen?.address as Record<string, string>)?.line1 || ""
  );
  const [taxPercent, setTaxPercent] = useState(kitchen?.tax_percent ?? 0);
  const [status, setStatus] = useState(kitchen?.status || "active");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);

    const payload = {
      name,
      slug,
      description: description || undefined,
      phone: phone || undefined,
      email: email || undefined,
      address: { line1, city },
      tax_percent: taxPercent,
      status,
    };

    try {
      const url = isEdit
        ? `/api/admin/kitchens?id=${kitchen.id}`
        : "/api/admin/kitchens";

      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok) {
        if (json.details) {
          setFieldErrors(json.details);
        }
        setError(json.error || "Something went wrong");
        setLoading(false);
        return;
      }

      router.push("/admin/kitchens");
      router.refresh();
    } catch {
      setError("Network error");
      setLoading(false);
    }
  }

  // Auto-generate slug from name
  function handleNameChange(val: string) {
    setName(val);
    if (!isEdit) {
      setSlug(val.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-gray-200 p-6 space-y-4 max-w-xl">
      <Input
        label="Kitchen Name"
        required
        value={name}
        onChange={(e) => handleNameChange(e.target.value)}
        error={fieldErrors.name?.[0]}
      />

      <Input
        label="Slug"
        required
        value={slug}
        onChange={(e) => setSlug(e.target.value)}
        placeholder="my-kitchen"
        error={fieldErrors.slug?.[0]}
      />

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Input
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Address Line 1"
          value={line1}
          onChange={(e) => setLine1(e.target.value)}
        />
        <Input
          label="City"
          required
          value={city}
          onChange={(e) => setCity(e.target.value)}
          error={fieldErrors["address.city"]?.[0]}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Input
          label="Tax %"
          type="number"
          min={0}
          max={100}
          step={0.01}
          value={taxPercent}
          onChange={(e) => setTaxPercent(parseFloat(e.target.value) || 0)}
        />
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
          >
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="closed">Closed</option>
          </select>
        </div>
      </div>

      {error && (
        <p className="text-red-600 text-sm">{error}</p>
      )}

      <div className="flex gap-3 pt-2">
        <Button type="submit" loading={loading}>
          {isEdit ? "Update Kitchen" : "Create Kitchen"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.back()}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
