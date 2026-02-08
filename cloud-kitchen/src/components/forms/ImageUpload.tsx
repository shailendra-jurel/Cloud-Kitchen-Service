"use client";

import { useState, useRef } from "react";
import Button from "@/components/ui/Button";

type ImageRecord = {
  id: string;
  url: string;
  position: number;
};

type Props = {
  itemId: string;
  kitchenId: string;
  images: ImageRecord[];
  onUpdate: () => void;
};

export default function ImageUpload({ itemId, kitchenId, images, onUpdate }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploading(true);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("item_id", itemId);
    formData.append("kitchen_id", kitchenId);
    formData.append("position", String(images.length));

    try {
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "Upload failed");
      } else {
        onUpdate();
      }
    } catch {
      setError("Network error");
    }

    setUploading(false);
    // Reset file input
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleDelete(imageId: string) {
    if (!confirm("Delete this image?")) return;

    const res = await fetch(
      `/api/admin/upload?id=${imageId}&kitchen_id=${kitchenId}`,
      { method: "DELETE" }
    );

    if (res.ok) {
      onUpdate();
    } else {
      alert("Failed to delete image");
    }
  }

  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-2">Images</p>

      {/* Existing images */}
      {images.length > 0 && (
        <div className="flex flex-wrap gap-3 mb-3">
          {images.map((img) => (
            <div key={img.id} className="relative group">
              <img
                src={img.url}
                alt=""
                className="w-20 h-20 rounded-lg object-cover border border-gray-200"
              />
              <button
                type="button"
                onClick={() => handleDelete(img.id)}
                className="absolute -top-2 -right-2 w-5 h-5 bg-red-600 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Upload button */}
      <div className="flex items-center gap-3">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={handleUpload}
          className="hidden"
        />
        <Button
          type="button"
          variant="secondary"
          loading={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? "Uploading..." : "+ Upload Image"}
        </Button>
      </div>

      {error && <p className="text-red-600 text-xs mt-1">{error}</p>}
    </div>
  );
}
