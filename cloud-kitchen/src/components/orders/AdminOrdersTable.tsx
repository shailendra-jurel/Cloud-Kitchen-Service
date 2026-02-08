"use client";

import { useState, useCallback, useEffect } from "react";
import Button from "@/components/ui/Button";

type OrderRow = {
  id: string;
  order_number: number;
  created_at: string;
  status: string;
  payment_status: string;
  total_cents: number;
  customer_note: string | null;
  items_snapshot: unknown;
};

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  accepted: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-800",
  completed: "bg-blue-100 text-blue-800",
};

export default function AdminOrdersTable({ kitchenId }: { kitchenId: string }) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/orders/action?kitchen_id=${kitchenId}`);
      const json = await res.json();
      setOrders(json.data || []);
    } catch {
      setOrders([]);
    }
    setLoading(false);
  }, [kitchenId]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  async function handleAction(orderId: string, action: "accept" | "reject") {
    const res = await fetch("/api/admin/orders/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: orderId, action }),
    });

    if (res.ok) {
      fetchOrders();
    } else {
      const json = await res.json();
      alert(json.error || "Failed to update order");
    }
  }

  function formatDate(iso: string): string {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatPrice(cents: number): string {
    return `₹${(cents / 100).toFixed(0)}`;
  }

  return (
    <div className="mt-8">
      <h2 className="text-lg font-bold mb-4">Orders</h2>

      {loading ? (
        <p className="text-gray-500 text-sm">Loading orders...</p>
      ) : orders.length === 0 ? (
        <p className="text-gray-400 text-sm">No orders yet.</p>
      ) : (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
          {/* Header (desktop) */}
          <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-4 py-2 bg-gray-50 text-xs font-medium text-gray-500 uppercase">
            <div className="col-span-1">#</div>
            <div className="col-span-2">Time</div>
            <div className="col-span-3">Items</div>
            <div className="col-span-1">Total</div>
            <div className="col-span-2">Status</div>
            <div className="col-span-3 text-right">Actions</div>
          </div>

          <div className="divide-y divide-gray-100">
            {orders.map((order) => {
              const snapshot = order.items_snapshot as {
                item_name: string;
                quantity: number;
                variant_name?: string;
              }[];
              const itemSummary = Array.isArray(snapshot)
                ? snapshot.map((s) => `${s.item_name}${s.variant_name ? ` (${s.variant_name})` : ""} x${s.quantity}`).join(", ")
                : "—";

              return (
                <div
                  key={order.id}
                  className="px-4 py-3 sm:grid sm:grid-cols-12 gap-2 items-center"
                >
                  <div className="col-span-1 font-mono text-sm font-medium">
                    #{order.order_number}
                  </div>
                  <div className="col-span-2 text-sm text-gray-600">
                    {formatDate(order.created_at)}
                  </div>
                  <div className="col-span-3 text-sm text-gray-700 truncate" title={itemSummary}>
                    {itemSummary}
                  </div>
                  <div className="col-span-1 text-sm font-semibold">
                    {formatPrice(order.total_cents)}
                  </div>
                  <div className="col-span-2">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        STATUS_COLORS[order.status] || "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <div className="col-span-3 flex justify-end gap-2 mt-2 sm:mt-0">
                    {order.status === "pending" && (
                      <>
                        <Button
                          variant="primary"
                          onClick={() => handleAction(order.id, "accept")}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => handleAction(order.id, "reject")}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {order.customer_note && (
                      <span className="text-xs text-gray-400 truncate max-w-[120px]" title={order.customer_note}>
                        {order.customer_note}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
