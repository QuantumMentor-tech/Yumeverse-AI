"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DeleteAllMemoriesButton() {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState("");
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);

  async function handleConfirm() {
    if (typed.trim().toUpperCase() !== "DELETE") return;
    setIsDeleting(true);
    setStatus(null);
    try {
      const res = await fetch("/api/memories?all=true", { method: "DELETE" });
      if (res.ok) {
        setStatus("All memories deleted.");
        setOpen(false);
        setTyped("");
      } else {
        setStatus("Could not delete memories. Please try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="danger"
        size="sm"
        onClick={() => setOpen(true)}
      >
        Delete all my memories
      </Button>

      {status && <p className="text-xs text-muted-foreground">{status}</p>}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete all memories"
        >
          <div className="w-full max-w-sm rounded-card border border-border bg-surface p-4 space-y-3 shadow-xl">
            <h3 className="font-heading text-base font-semibold">
              Delete all my memories?
            </h3>
            <p className="text-xs text-muted-foreground">
              Type <strong>DELETE</strong> to permanently erase all saved
              character memories and relationship states across your account.
            </p>
            <Input
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder="Type DELETE"
              aria-label="Type DELETE to confirm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  setTyped("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={typed.trim().toUpperCase() !== "DELETE"}
                isLoading={isDeleting}
                onClick={() => void handleConfirm()}
              >
                Delete all
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
