"use client";

import * as React from "react";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface ImageScanRow {
  id: string;
  owner_id: string;
  storage_path: string;
  status: string;
  provider: string;
  categories: Record<string, boolean>;
  signedUrl: string | null;
  created_at: string;
}

export function AdminImagesQueue({
  initialScans,
}: {
  initialScans: ImageScanRow[];
}) {
  const [scans, setScans] = React.useState(initialScans);
  const [revealedIds, setRevealedIds] = React.useState<Set<string>>(new Set());
  const [busyId, setBusyId] = React.useState<string | null>(null);

  async function handleDecision(scanId: string, decision: "approved" | "rejected") {
    setBusyId(scanId);
    try {
      const res = await fetch("/api/admin/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scanId, decision }),
      });
      if (res.ok) {
        setScans((prev) => prev.filter((s) => s.id !== scanId));
      }
    } finally {
      setBusyId(null);
    }
  }

  if (scans.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
        No images pending review.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {scans.map((scan) => {
        const isRevealed = revealedIds.has(scan.id);
        return (
          <div
            key={scan.id}
            className="space-y-3 rounded-card border border-border bg-surface p-4"
          >
            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-md bg-surface-2">
              {scan.signedUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={scan.signedUrl}
                    alt="Quarantined avatar"
                    className={`h-full w-full object-cover transition-all ${
                      isRevealed ? "" : "blur-xl scale-110"
                    }`}
                  />
                  {!isRevealed && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/40">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setRevealedIds((prev) => new Set(prev).add(scan.id))
                        }
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Click to reveal
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  Image hidden for safety
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1">
              <Badge variant="outline">{scan.provider}</Badge>
              {Object.entries(scan.categories ?? {})
                .filter(([, v]) => Boolean(v))
                .map(([k]) => (
                  <Badge key={k} variant="accent">
                    {k}
                  </Badge>
                ))}
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                className="flex-1"
                disabled={busyId === scan.id}
                onClick={() => void handleDecision(scan.id, "approved")}
              >
                Approve
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                className="flex-1"
                disabled={busyId === scan.id}
                onClick={() => void handleDecision(scan.id, "rejected")}
              >
                Reject
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
