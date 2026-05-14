"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";

type SettingsTab = "general" | "team" | "apikeys" | "webhooks";

export default function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>("general");

  const { data: tenant, refetch: refetchTenant } = trpc.settings.getTenant.useQuery();
  const { data: apiKeys, refetch: refetchKeys } = trpc.settings.getApiKeys.useQuery(undefined, { enabled: tab === "apikeys" });
  const { data: webhooks, refetch: refetchWebhooks } = trpc.settings.getWebhooks.useQuery(undefined, { enabled: tab === "webhooks" });
  const { data: users, refetch: refetchUsers } = trpc.users.list.useQuery(undefined, { enabled: tab === "team" });

  const [tenantForm, setTenantForm] = useState({ name: "", timezone: "UTC", currency: "USD" });
  const [newKey, setNewKey] = useState<{ rawKey: string } | null>(null);
  const [keyForm, setKeyForm] = useState({ name: "", scopes: ["products:read", "stock:read"] });
  const [webhookForm, setWebhookForm] = useState({ name: "", url: "", events: ["stock.updated"] });
  const [inviteForm, setInviteForm] = useState({ email: "", name: "", role: "STAFF" as const });

  const updateTenantMutation = trpc.settings.updateTenant.useMutation({ onSuccess: () => void refetchTenant() });
  const createKeyMutation = trpc.settings.createApiKey.useMutation({
    onSuccess: (data) => { setNewKey(data); void refetchKeys(); },
  });
  const revokeKeyMutation = trpc.settings.revokeApiKey.useMutation({ onSuccess: () => void refetchKeys() });
  const createWebhookMutation = trpc.settings.createWebhook.useMutation({ onSuccess: () => void refetchWebhooks() });
  const deleteWebhookMutation = trpc.settings.deleteWebhook.useMutation({ onSuccess: () => void refetchWebhooks() });
  const testWebhookMutation = trpc.settings.testWebhook.useMutation();
  const inviteMutation = trpc.users.invite.useMutation({ onSuccess: () => { void refetchUsers(); setInviteForm({ email: "", name: "", role: "STAFF" }); } });

  const TABS = [
    { key: "general" as const, label: "General" },
    { key: "team" as const, label: "Team" },
    { key: "apikeys" as const, label: "API Keys" },
    { key: "webhooks" as const, label: "Webhooks" },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      <div className="flex border-b">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={`border-b-2 px-4 py-2 text-sm font-medium ${tab === t.key ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* General */}
      {tab === "general" && tenant && (
        <div className="rounded-xl border bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">Tenant Settings</h2>
          <form onSubmit={(e) => { e.preventDefault(); updateTenantMutation.mutate({ name: tenantForm.name || undefined, timezone: tenantForm.timezone, currency: tenantForm.currency }); }} className="space-y-4 max-w-md">
            <div>
              <label className="mb-1 block text-sm font-medium">Tenant Name</label>
              <input
                defaultValue={tenant.name}
                onChange={(e) => setTenantForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Timezone</label>
              <select
                defaultValue={tenant.timezone}
                onChange={(e) => setTenantForm((f) => ({ ...f, timezone: e.target.value }))}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                {["UTC", "America/New_York", "America/Chicago", "America/Los_Angeles", "Europe/London", "Europe/Paris", "Asia/Tokyo", "Asia/Shanghai", "Asia/Kolkata"].map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Currency</label>
              <select
                defaultValue={tenant.currency}
                onChange={(e) => setTenantForm((f) => ({ ...f, currency: e.target.value }))}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                {["USD", "EUR", "GBP", "JPY", "CAD", "AUD", "INR", "NPR"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="pt-2">
              <button type="submit" disabled={updateTenantMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-60">
                {updateTenantMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>

          {/* Plan Info */}
          <div className="mt-6 border-t pt-6">
            <h3 className="mb-2 font-semibold">Plan</h3>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-indigo-700">{tenant.plan}</span>
              <span className="text-sm text-gray-500">
                {tenant.maxUsers} users · {tenant.maxWarehouses} warehouses · {tenant.maxSkus} SKUs
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Team */}
      {tab === "team" && (
        <div className="space-y-4">
          <div className="rounded-xl border bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold">Invite Team Member</h2>
            <form onSubmit={(e) => { e.preventDefault(); inviteMutation.mutate(inviteForm); }} className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="mb-1 block text-xs font-medium">Name *</label>
                <input value={inviteForm.name} onChange={(e) => setInviteForm((f) => ({ ...f, name: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm w-40" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Email *</label>
                <input type="email" value={inviteForm.email} onChange={(e) => setInviteForm((f) => ({ ...f, email: e.target.value }))} required className="rounded-lg border px-3 py-2 text-sm w-52" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Role</label>
                <select value={inviteForm.role} onChange={(e) => setInviteForm((f) => ({ ...f, role: e.target.value as typeof inviteForm.role }))} className="rounded-lg border px-3 py-2 text-sm">
                  <option value="STAFF">Staff</option>
                  <option value="MANAGER">Manager</option>
                  <option value="VIEWER">Viewer</option>
                </select>
              </div>
              <button type="submit" disabled={inviteMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-60">
                {inviteMutation.isPending ? "Inviting..." : "Invite"}
              </button>
            </form>
          </div>

          <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3 text-left">Name</th>
                  <th className="px-3 py-3 text-left">Email</th>
                  <th className="px-3 py-3 text-left">Role</th>
                  <th className="px-3 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(users ?? []).map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium">{u.name}</td>
                    <td className="px-3 py-3 text-gray-600">{u.email}</td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">{u.role}</span>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${u.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {u.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* API Keys */}
      {tab === "apikeys" && (
        <div className="space-y-4">
          {newKey && (
            <div className="rounded-xl border border-green-300 bg-green-50 p-4">
              <p className="text-sm font-semibold text-green-800 mb-1">API Key Created — Copy it now, it will not be shown again!</p>
              <code className="block rounded bg-white border px-3 py-2 text-sm font-mono text-green-900 break-all">{newKey.rawKey}</code>
              <button onClick={() => setNewKey(null)} className="mt-2 text-xs text-green-700 hover:underline">Dismiss</button>
            </div>
          )}

          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold">Create API Key</h2>
            <form onSubmit={(e) => { e.preventDefault(); createKeyMutation.mutate({ name: keyForm.name, scopes: keyForm.scopes }); }} className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="mb-1 block text-xs font-medium">Name *</label>
                <input value={keyForm.name} onChange={(e) => setKeyForm((f) => ({ ...f, name: e.target.value }))} required placeholder="My Integration" className="rounded-lg border px-3 py-2 text-sm w-48" />
              </div>
              <button type="submit" disabled={createKeyMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-60">
                {createKeyMutation.isPending ? "Creating..." : "Create Key"}
              </button>
            </form>
          </div>

          <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3 text-left">Name</th>
                  <th className="px-3 py-3 text-left">Prefix</th>
                  <th className="px-3 py-3 text-left">Scopes</th>
                  <th className="px-3 py-3 text-left">Last Used</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {(apiKeys ?? []).map((k) => (
                  <tr key={k.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium">{k.name}</td>
                    <td className="px-3 py-3 font-mono text-xs">{k.keyPrefix}...</td>
                    <td className="px-3 py-3 text-xs text-gray-500">{k.scopes.join(", ")}</td>
                    <td className="px-3 py-3 text-xs text-gray-400">{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleDateString() : "Never"}</td>
                    <td className="px-3 py-3 text-right">
                      <button onClick={() => { if (confirm("Revoke this API key?")) revokeKeyMutation.mutate({ id: k.id }); }} className="text-xs text-red-500 hover:underline">Revoke</button>
                    </td>
                  </tr>
                ))}
                {(apiKeys ?? []).length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-gray-500">No API keys.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Webhooks */}
      {tab === "webhooks" && (
        <div className="space-y-4">
          <div className="rounded-xl border bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold">Add Webhook</h2>
            <form onSubmit={(e) => { e.preventDefault(); createWebhookMutation.mutate(webhookForm); }} className="space-y-3 max-w-lg">
              <div>
                <label className="mb-1 block text-xs font-medium">Name</label>
                <input value={webhookForm.name} onChange={(e) => setWebhookForm((f) => ({ ...f, name: e.target.value }))} required className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">URL</label>
                <input type="url" value={webhookForm.url} onChange={(e) => setWebhookForm((f) => ({ ...f, url: e.target.value }))} required placeholder="https://..." className="w-full rounded-lg border px-3 py-2 text-sm" />
              </div>
              <button type="submit" disabled={createWebhookMutation.isPending} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-60">
                {createWebhookMutation.isPending ? "Adding..." : "Add Webhook"}
              </button>
            </form>
          </div>

          <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-xs font-medium uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3 text-left">Name</th>
                  <th className="px-3 py-3 text-left">URL</th>
                  <th className="px-3 py-3 text-left">Events</th>
                  <th className="px-3 py-3 text-left">Status</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {(webhooks ?? []).map((w) => (
                  <tr key={w.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium">{w.name}</td>
                    <td className="px-3 py-3 text-xs text-gray-500 max-w-xs truncate">{w.url}</td>
                    <td className="px-3 py-3 text-xs text-gray-500">{w.events.join(", ")}</td>
                    <td className="px-3 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${w.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                        {w.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => testWebhookMutation.mutate({ id: w.id })} className="text-xs text-indigo-600 hover:underline">Test</button>
                        <button onClick={() => { if (confirm("Delete webhook?")) deleteWebhookMutation.mutate({ id: w.id }); }} className="text-xs text-red-500 hover:underline">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {(webhooks ?? []).length === 0 && (
                  <tr><td colSpan={5} className="py-6 text-center text-gray-500">No webhooks.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
