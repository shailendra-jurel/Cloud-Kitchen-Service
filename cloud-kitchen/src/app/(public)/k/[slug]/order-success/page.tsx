"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function OrderSuccessContent({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order") || "—";
  const totalCents = parseInt(searchParams.get("total") || "0");

  return (
    <main className="min-h-screen bg-white flex flex-col items-center justify-center px-4">
      <div className="text-center max-w-sm">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold mb-2">Order Placed!</h1>
        <p className="text-gray-500 mb-1">
          Order #{orderNumber}
        </p>
        {totalCents > 0 && (
          <p className="text-lg font-semibold mb-4">
            Total: ₹{(totalCents / 100).toFixed(0)}
          </p>
        )}
        <p className="text-sm text-gray-500 mb-6">
          Your order has been sent to the kitchen. Payment will be collected on delivery.
        </p>
        <a
          href={`/k/${slug}`}
          className="inline-block px-6 py-2.5 bg-black text-white rounded-lg font-medium text-sm hover:bg-gray-800 transition-colors"
        >
          Back to Menu
        </a>
      </div>
    </main>
  );
}

export default function OrderSuccessPage({
  params,
}: {
  params: { slug: string };
}) {
  return (
    <Suspense fallback={<main className="min-h-screen flex items-center justify-center"><p>Loading...</p></main>}>
      <OrderSuccessContent slug={params.slug} />
    </Suspense>
  );
}
