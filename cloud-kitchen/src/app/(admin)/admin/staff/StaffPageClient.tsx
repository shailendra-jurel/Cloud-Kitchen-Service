"use client";

import { useState, useCallback, useEffect } from "react";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import EmptyState from "@/components/ui/EmptyState";
import type { Kitchen } from "@/lib/db";

type StaffRow = {
  id: string;
  kitchen_id: string;
  user_id: string;
  role: string;
  created_at: string;
  user_profiles: {
    display_name: string | null;
    phone: string | null;
  } | null;
};

const ROLES = ["owner", "manager", "chef", "cashier", "viewer"] as const;

export default function StaffPageClient({ kitchens }: { kitchens: Kitchen[] }) {
  const [selectedKitchen, setSelectedKitchen] = useState(kitchens[0]?.id || "");
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(false);

  // Add staff form
  const [showAdd, setShowAdd] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<string>("chef");
  const [addError, setAddError] = useState<string | null>(null);
  const [addLoading, setAddLoading] = useState(false);

  // Invite staff form
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("chef");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);

  const fetchStaff = useCallback(async (kitchenId: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/kitchens?action=list_staff&kitchen_id=${kitchenId}`);
      const json = await res.json();
      setStaff(json.data || []);
    } catch {
      setStaff([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (selectedKitchen) {
      fetchStaff(selectedKitchen);
    }
  }, [selectedKitchen, fetchStaff]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddError(null);
    setAddLoading(true);

    try {
      const res = await fetch("/api/admin/kitchens?action=assign_staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kitchen_id: selectedKitchen,
          email: newEmail,
          role: newRole,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setAddError(json.error || "Failed to add staff");
      } else {
        setNewEmail("");
        setShowAdd(false);
        fetchStaff(selectedKitchen);
      }
    } catch {
      setAddError("Network error");
    }

    setAddLoading(false);
  }

  async function handleRemove(staffId: string) {
    if (!confirm("Remove this staff member?")) return;

    const res = await fetch(
      `/api/admin/kitchens?action=remove_staff&staff_id=${staffId}&kitchen_id=${selectedKitchen}`,
      { method: "DELETE" }
    );

    if (res.ok) {
      fetchStaff(selectedKitchen);
    } else {
      alert("Failed to remove staff");
    }
  }

  async function handleRoleChange(staffId: string, newStaffRole: string) {
    const res = await fetch("/api/admin/kitchens?action=update_staff_role", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staff_id: staffId,
        kitchen_id: selectedKitchen,
        role: newStaffRole,
      }),
    });

    if (res.ok) {
      fetchStaff(selectedKitchen);
    } else {
      alert("Failed to update role");
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);
    setInviteLoading(true);

    try {
      const res = await fetch("/api/admin/staff/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kitchen_id: selectedKitchen,
          email: inviteEmail,
          role: inviteRole,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setInviteError(json.error || "Failed to send invite");
      } else {
        setInviteSuccess(json.message);
        setInviteEmail("");
        fetchStaff(selectedKitchen);
      }
    } catch {
      setInviteError("Network error");
    }

    setInviteLoading(false);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Staff Management</h1>
      </div>

      {kitchens.length === 0 ? (
        <EmptyState
          title="No kitchens"
          description="You need to be a kitchen manager or admin to manage staff."
        />
      ) : (
        <>
          {/* Kitchen selector */}
          {kitchens.length > 1 && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Kitchen</label>
              <select
                value={selectedKitchen}
                onChange={(e) => setSelectedKitchen(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
              >
                {kitchens.map((k) => (
                  <option key={k.id} value={k.id}>{k.name}</option>
                ))}
              </select>
            </div>
          )}

          {/* Add form */}
          {showAdd ? (
            <form onSubmit={handleAdd} className="bg-white border border-gray-200 rounded-lg p-4 mb-4 max-w-md space-y-3">
              <h3 className="font-semibold">Add Staff Member</h3>
              <Input
                label="User Email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="user@example.com"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              {addError && <p className="text-red-600 text-sm">{addError}</p>}
              <div className="flex gap-2">
                <Button type="submit" loading={addLoading}>Add</Button>
                <Button type="button" variant="secondary" onClick={() => setShowAdd(false)}>Cancel</Button>
              </div>
            </form>
          ) : (
            <div className="flex gap-2 mb-4">
              <Button onClick={() => { setShowAdd(true); setShowInvite(false); }}>+ Add Existing User</Button>
              <Button variant="secondary" onClick={() => { setShowInvite(true); setShowAdd(false); }}>Send Invite</Button>
            </div>
          )}

          {/* Invite form */}
          {showInvite && (
            <form onSubmit={handleInvite} className="bg-white border border-blue-200 rounded-lg p-4 mb-4 max-w-md space-y-3">
              <h3 className="font-semibold">Invite New Staff Member</h3>
              <p className="text-xs text-gray-500">
                Send a magic link email. The user will be auto-assigned to this kitchen upon accepting.
              </p>
              <Input
                label="Email Address"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="newstaff@example.com"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              {inviteError && <p className="text-red-600 text-sm">{inviteError}</p>}
              {inviteSuccess && <p className="text-green-600 text-sm">{inviteSuccess}</p>}
              <div className="flex gap-2">
                <Button type="submit" loading={inviteLoading}>Send Invite</Button>
                <Button type="button" variant="secondary" onClick={() => { setShowInvite(false); setInviteError(null); setInviteSuccess(null); }}>Cancel</Button>
              </div>
            </form>
          )}

          {/* Staff list */}
          {loading ? (
            <p className="text-gray-500 text-sm">Loading...</p>
          ) : staff.length === 0 ? (
            <EmptyState title="No staff assigned" description="Add team members to this kitchen." />
          ) : (
            <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
              {staff.map((s) => (
                <div key={s.id} className="flex items-center justify-between px-4 py-3">
                  <div>
                    <p className="font-medium text-gray-900">
                      {s.user_profiles?.display_name || (s.user_id ? s.user_id.slice(0, 8) : "Unknown User")}
                    </p>
                    <p className="text-xs text-gray-500">{s.user_profiles?.phone || "—"}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <select
                      value={s.role}
                      onChange={(e) => handleRoleChange(s.id, e.target.value)}
                      className="px-2 py-1 border border-gray-200 rounded text-sm"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                    <Button variant="ghost" onClick={() => handleRemove(s.id)}>
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
