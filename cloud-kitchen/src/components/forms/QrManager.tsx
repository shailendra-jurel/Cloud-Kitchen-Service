"use client";

import { useState, useCallback, useEffect } from "react";
import { QRCodeSVG } from "qrcode.react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";

type QrRow = {
  code: string;
  kitchen_id: string;
  table_label: string | null;
  created_at: string;
};

export default function QrManager({
  kitchenId,
  kitchenSlug,
  appUrl,
}: {
  kitchenId: string;
  kitchenSlug: string;
  appUrl: string;
}) {
  const [qrCodes, setQrCodes] = useState<QrRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form
  const [showForm, setShowForm] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [tableLabel, setTableLabel] = useState("");
  const [createLoading, setCreateLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchQrs = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/admin/kitchens?action=list_qr&kitchen_id=${kitchenId}`
      );
      const json = await res.json();
      setQrCodes(json.data || []);
    } catch {
      setQrCodes([]);
    }
    setLoading(false);
  }, [kitchenId]);

  useEffect(() => {
    fetchQrs();
  }, [fetchQrs]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCreateLoading(true);

    try {
      const res = await fetch("/api/admin/kitchens?action=create_qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode,
          kitchen_id: kitchenId,
          table_label: tableLabel || undefined,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || "Failed to create QR");
      } else {
        setNewCode("");
        setTableLabel("");
        setShowForm(false);
        fetchQrs();
      }
    } catch {
      setError("Network error");
    }

    setCreateLoading(false);
  }

  async function handleDelete(code: string) {
    if (!confirm("Delete this QR code?")) return;

    const res = await fetch(
      `/api/admin/kitchens?action=delete_qr&code=${encodeURIComponent(code)}&kitchen_id=${kitchenId}`,
      { method: "DELETE" }
    );

    if (res.ok) {
      fetchQrs();
    } else {
      alert("Failed to delete QR");
    }
  }

  function generateCode() {
    const rand = Math.random().toString(36).substring(2, 10);
    setNewCode(`${kitchenSlug}-${rand}`);
  }

  return (
    <div className="mt-8">
      <h2 className="text-lg font-bold mb-4">QR Codes</h2>

      {showForm ? (
        <form onSubmit={handleCreate} className="bg-white border border-gray-200 rounded-lg p-4 mb-4 max-w-md space-y-3">
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <Input
                label="QR Code ID"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="unique-code"
              />
            </div>
            <Button type="button" variant="secondary" onClick={generateCode}>
              Generate
            </Button>
          </div>
          <Input
            label="Table Label (optional)"
            value={tableLabel}
            onChange={(e) => setTableLabel(e.target.value)}
            placeholder="Table 5"
          />
          {error && <p className="text-red-600 text-sm">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" loading={createLoading}>Create QR</Button>
            <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <Button className="mb-4" onClick={() => setShowForm(true)}>+ New QR Code</Button>
      )}

      {loading ? (
        <p className="text-gray-500 text-sm">Loading...</p>
      ) : qrCodes.length === 0 ? (
        <p className="text-gray-400 text-sm">No QR codes yet.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {qrCodes.map((qr) => {
            const qrUrl = `${appUrl}/qr/${encodeURIComponent(qr.code)}`;
            return (
              <div
                key={qr.code}
                className="bg-white border border-gray-200 rounded-lg p-4"
              >
                {/* QR Image */}
                <div className="flex justify-center mb-3">
                  <QRCodeSVG
                    value={qrUrl}
                    size={160}
                    level="M"
                    includeMargin
                    className="rounded"
                  />
                </div>

                <p className="font-mono text-sm font-medium text-gray-900 text-center">
                  {qr.code}
                </p>
                {qr.table_label && (
                  <p className="text-xs text-gray-500 text-center mt-0.5">
                    Table: {qr.table_label}
                  </p>
                )}
                <p className="text-xs text-blue-600 break-all text-center mt-1">
                  {qrUrl}
                </p>

                <div className="flex justify-center gap-2 mt-3">
                  <Button
                    variant="secondary"
                    onClick={() => navigator.clipboard.writeText(qrUrl)}
                  >
                    Copy URL
                  </Button>
                  <Button variant="ghost" onClick={() => handleDelete(qr.code)}>
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
