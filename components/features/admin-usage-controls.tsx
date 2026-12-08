"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AdminUsageControls({
  currentMode,
  defaultMessages,
}: {
  currentMode: string;
  defaultMessages: number;
}) {
  const router = useRouter();
  const [mode, setMode] = React.useState(currentMode);
  const [duration, setDuration] = React.useState("30");
  const [newDefaultMsgs, setNewDefaultMsgs] = React.useState(
    String(defaultMessages)
  );
  const [targetUserId, setTargetUserId] = React.useState("");
  const [overrideMsgs, setOverrideMsgs] = React.useState("200");
  const [reason, setReason] = React.useState("");
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [isBusy, setIsBusy] = React.useState(false);

  async function postAction(payload: Record<string, unknown>) {
    setIsBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setStatusMsg(data?.error ?? "Action failed.");
        return;
      }
      setStatusMsg("Saved.");
      router.refresh();
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-4">
      <h2 className="font-heading text-base font-semibold">Admin Controls</h2>
      {statusMsg && (
        <p className="text-xs text-muted-foreground">{statusMsg}</p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {/* Force Service Mode */}
        <div className="space-y-2 rounded-md border border-border bg-surface-2/40 p-3">
          <p className="text-xs font-semibold">Force service mode</p>
          <select
            aria-label="Service mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-surface px-2 text-xs"
          >
            <option value="normal">normal</option>
            <option value="conserve">conserve</option>
            <option value="at_capacity">at_capacity</option>
          </select>
          <Input
            type="number"
            min={1}
            max={1440}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Minutes"
            aria-label="Force mode duration minutes"
          />
          <Button
            type="button"
            size="sm"
            disabled={isBusy}
            onClick={() =>
              void postAction({
                action: "force_mode",
                mode,
                durationMinutes: Number(duration) || 30,
              })
            }
          >
            Apply mode
          </Button>
        </div>

        {/* Adjust Default Quotas */}
        <div className="space-y-2 rounded-md border border-border bg-surface-2/40 p-3">
          <p className="text-xs font-semibold">Default daily messages</p>
          <Input
            type="number"
            min={1}
            value={newDefaultMsgs}
            onChange={(e) => setNewDefaultMsgs(e.target.value)}
            aria-label="Default daily messages"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={isBusy}
            onClick={() =>
              void postAction({
                action: "update_defaults",
                messages: Number(newDefaultMsgs) || 100,
                regenerations: 40,
                drafts: 10,
              })
            }
          >
            Save default
          </Button>
        </div>

        {/* Per-User Override / Reset */}
        <div className="space-y-2 rounded-md border border-border bg-surface-2/40 p-3">
          <p className="text-xs font-semibold">User quota override / reset</p>
          <Input
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            placeholder="User UUID"
            aria-label="Target user ID"
          />
          <Input
            type="number"
            value={overrideMsgs}
            onChange={(e) => setOverrideMsgs(e.target.value)}
            placeholder="Messages limit"
            aria-label="Override messages limit"
          />
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Required audit reason"
            aria-label="Override reason"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isBusy || !targetUserId || !reason}
              onClick={() =>
                void postAction({
                  action: "override_user",
                  userId: targetUserId.trim(),
                  messages: Number(overrideMsgs) || 200,
                  reason: reason.trim(),
                })
              }
            >
              Override
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={isBusy || !targetUserId || !reason}
              onClick={() =>
                void postAction({
                  action: "reset_user",
                  userId: targetUserId.trim(),
                  reason: reason.trim(),
                })
              }
            >
              Reset today
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
