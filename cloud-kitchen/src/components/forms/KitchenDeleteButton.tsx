"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";

export default function KitchenDeleteButton({ kitchenId }: { kitchenId: string }) {
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  async function handleDelete() {
    setLoading(true);
    const res = await fetch(`/api/admin/kitchens?id=${kitchenId}`, {
      method: "DELETE",
    });

    if (res.ok) {
      router.push("/admin/kitchens");
      router.refresh();
    } else {
      setLoading(false);
      alert("Failed to delete kitchen");
    }
  }

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Delete
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-red-600">Are you sure?</span>
      <Button variant="danger" loading={loading} onClick={handleDelete}>
        Yes, Delete
      </Button>
      <Button variant="secondary" onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </div>
  );
}
