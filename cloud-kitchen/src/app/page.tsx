import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4">
      <h1 className="text-3xl font-bold mb-2">Cloud Kitchen</h1>
      <p className="text-gray-600 mb-8 text-center">
        QR-based menu &amp; ordering platform
      </p>
      <Link
        href="/admin"
        className="px-6 py-3 bg-black text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
      >
        Go to Admin Portal
      </Link>
    </main>
  );
}
