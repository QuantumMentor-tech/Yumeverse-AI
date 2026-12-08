"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WarningBanner({
  initialWarning,
}: {
  initialWarning: string | null;
}) {
  const [warning, setWarning] = React.useState<string | null>(initialWarning);
  const [isAck, setIsAck] = React.useState(false);

  if (!warning) return null;

  async function handleAcknowledge() {
    setIsAck(true);
    try {
      const res = await fetch("/api/warnings/acknowledge", { method: "POST" });
      if (res.ok) setWarning(null);
    } finally {
      setIsAck(false);
    }
  }

  return (
    <div
      role="alert"
      className="border-b border-warning/40 bg-warning/10 px-4 py-3 text-sm"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-warning">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="text-foreground">
            <strong>Moderation notice:</strong> {warning}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          isLoading={isAck}
          onClick={() => void handleAcknowledge()}
        >
          Acknowledge
        </Button>
      </div>
    </div>
  );
}
