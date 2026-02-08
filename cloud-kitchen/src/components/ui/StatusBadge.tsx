const colors: Record<string, string> = {
  active: "bg-green-100 text-green-800",
  paused: "bg-yellow-100 text-yellow-800",
  closed: "bg-red-100 text-red-800",
  pending: "bg-gray-100 text-gray-800",
};

export default function StatusBadge({ status }: { status: string }) {
  const color = colors[status] || "bg-gray-100 text-gray-600";
  return (
    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {status}
    </span>
  );
}
