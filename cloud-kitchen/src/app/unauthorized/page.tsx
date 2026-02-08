import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4">
      <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
      <p className="text-gray-500 mb-6 text-center max-w-md">
        Your account does not have admin or kitchen staff privileges.
        Contact your administrator to get access.
      </p>
      <Link
        href="/"
        className="px-6 py-2.5 bg-black text-white rounded-md font-medium text-sm hover:bg-gray-800 transition-colors"
      >
        Go Home
      </Link>
    </main>
  );
}
