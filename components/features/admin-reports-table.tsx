"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ReportRow {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: string;
  priority: number;
  created_at: string;
}

export function AdminReportsTable({
  initialReports,
}: {
  initialReports: ReportRow[];
}) {
  const router = useRouter();
  const [reports, setReports] = React.useState(initialReports);
  const [statusFilter, setStatusFilter] = React.useState<string>("open");
  const [typeFilter, setTypeFilter] = React.useState<string>("all");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [isDismissing, setIsDismissing] = React.useState(false);

  const filtered = reports.filter((r) => {
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (typeFilter !== "all" && r.target_type !== typeFilter) return false;
    return true;
  });

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleBulkDismiss() {
    if (selectedIds.length === 0 || isDismissing) return;
    setIsDismissing(true);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportIds: selectedIds }),
      });
      if (res.ok) {
        setReports((prev) =>
          prev.map((r) =>
            selectedIds.includes(r.id) ? { ...r, status: "dismissed" } : r
          )
        );
        setSelectedIds([]);
        router.refresh();
      }
    } finally {
      setIsDismissing(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-3 text-xs"
          >
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="in_review">In review</option>
            <option value="actioned">Actioned</option>
            <option value="dismissed">Dismissed</option>
          </select>

          <select
            aria-label="Filter by target type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-3 text-xs"
          >
            <option value="all">All types</option>
            <option value="character">Character</option>
            <option value="avatar">Avatar</option>
            <option value="message">Message</option>
            <option value="user">User</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            isLoading={isDismissing}
            onClick={() => void handleBulkDismiss()}
          >
            Dismiss selected ({selectedIds.length})
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
          No reports match the current filters.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4"
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  aria-label={`Select report ${r.id}`}
                  checked={selectedIds.includes(r.id)}
                  onChange={() => toggleSelect(r.id)}
                  className="mt-1 h-4 w-4"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.priority === 1 && (
                      <Badge variant="accent">P1 Urgent</Badge>
                    )}
                    <Badge variant="default">{r.target_type}</Badge>
                    <Badge variant="outline">{r.status}</Badge>
                  </div>
                  <p className="text-sm text-foreground">{r.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <Button asChild size="sm" variant="secondary">
                <Link href={`/admin/reports/${r.id}`}>Review</Link>
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
