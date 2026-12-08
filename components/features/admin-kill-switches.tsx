"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { KillSwitchKey, KillSwitches } from "@/lib/ops/kill-switches";

interface InviteItem {
  id: string;
  label: string | null;
  used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

const SWITCH_LABELS: Array<{ key: KillSwitchKey; label: string }> = [
  { key: "signups_disabled", label: "Disable signups" },
  { key: "chat_disabled", label: "Disable chat" },
  { key: "character_creation_disabled", label: "Disable character creation" },
  { key: "image_uploads_disabled", label: "Disable image uploads" },
  { key: "maintenance_mode", label: "Maintenance mode" },
  { key: "invite_only", label: "Invite-only signups" },
];

export function AdminKillSwitchesPanel({
  initialSwitches,
}: {
  initialSwitches: KillSwitches;
}) {
  const router = useRouter();
  const [switches, setSwitches] = React.useState(initialSwitches);
  const [invites, setInvites] = React.useState<InviteItem[]>([]);
  const [inviteLabel, setInviteLabel] = React.useState("");
  const [latestCode, setLatestCode] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    void fetch("/api/admin/invites")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { invites?: InviteItem[] } | null) => {
        if (d?.invites) setInvites(d.invites);
      })
      .catch(() => {});
  }, []);

  async function toggleSwitch(key: KillSwitchKey) {
    setBusy(true);
    try {
      const next = !switches[key];
      const res = await fetch("/api/admin/kill-switches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, enabled: next }),
      });
      if (res.ok) {
        const data = (await res.json()) as { switches: KillSwitches };
        setSwitches(data.switches);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateInvite() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: inviteLabel }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          invite: { id: string; code: string; expiresAt: string };
        };
        setLatestCode(data.invite.code);
        setInviteLabel("");
        const listRes = await fetch("/api/admin/invites");
        if (listRes.ok) {
          const listData = (await listRes.json()) as { invites: InviteItem[] };
          setInvites(listData.invites);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(id: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/invites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setInvites((prev) =>
          prev.map((inv) =>
            inv.id === id
              ? { ...inv, revoked_at: new Date().toISOString() }
              : inv
          )
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-4">
      <h2 className="font-heading text-base font-semibold">
        Kill Switches &amp; Invite Codes
      </h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {SWITCH_LABELS.map(({ key, label }) => {
          const active = switches[key];
          return (
            <button
              key={key}
              type="button"
              disabled={busy}
              aria-pressed={active}
              onClick={() => void toggleSwitch(key)}
              className={`flex min-h-[44px] items-center justify-between rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                active
                  ? "border-danger bg-danger/10 text-danger"
                  : "border-border bg-surface-2/40 text-foreground"
              }`}
            >
              <span>{label}</span>
              <span>{active ? "ON" : "OFF"}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <p className="text-xs font-semibold">Closed-Beta Invite Codes</p>
        <div className="flex flex-wrap gap-2">
          <Input
            value={inviteLabel}
            onChange={(e) => setInviteLabel(e.target.value)}
            placeholder="Optional label (e.g. tester name)"
            aria-label="Invite code label"
            className="max-w-xs"
          />
          <Button
            type="button"
            size="sm"
            disabled={busy}
            onClick={() => void handleCreateInvite()}
            className="min-h-[44px]"
          >
            Generate invite code
          </Button>
        </div>
        {latestCode && (
          <p className="rounded-md border border-primary/40 bg-surface-2 px-3 py-2 text-xs">
            New invite code (copy now, stored hashed):{" "}
            <strong className="font-mono">{latestCode}</strong>
          </p>
        )}
        {invites.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-1.5 pr-3">Label</th>
                  <th className="py-1.5 pr-3">Status</th>
                  <th className="py-1.5">Action</th>
                </tr>
              </thead>
              <tbody>
                {invites.slice(0, 10).map((inv) => {
                  const status = inv.revoked_at
                    ? "Revoked"
                    : inv.used_at
                      ? "Used"
                      : "Active";
                  return (
                    <tr key={inv.id} className="border-b border-border/50">
                      <td className="py-1.5 pr-3">{inv.label || "—"}</td>
                      <td className="py-1.5 pr-3">{status}</td>
                      <td className="py-1.5">
                        {status === "Active" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            disabled={busy}
                            onClick={() => void handleRevoke(inv.id)}
                          >
                            Revoke
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
