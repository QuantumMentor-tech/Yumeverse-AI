"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PrivacyRightsCard() {
  const router = useRouter();
  const [isExporting, setIsExporting] = React.useState(false);
  const [exportMsg, setExportMsg] = React.useState<string | null>(null);
  const [exportUrl, setExportUrl] = React.useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [typedDelete, setTypedDelete] = React.useState("");
  const [anonymizePublic, setAnonymizePublic] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  async function handleExport() {
    if (isExporting) return;
    setIsExporting(true);
    setExportMsg(null);
    setExportUrl(null);
    try {
      const res = await fetch("/api/privacy/export", { method: "POST" });
      const data = (await res.json().catch(() => null)) as {
        signedUrl?: string | null;
        inlineJson?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setExportMsg(data?.error?.message ?? "Could not export data.");
        return;
      }

      if (data?.signedUrl) {
        setExportUrl(data.signedUrl);
        setExportMsg("Your export is ready (link expires in 10 minutes).");
      } else if (data?.inlineJson) {
        const blob = new Blob([data.inlineJson], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "yumeverse-export.json";
        a.click();
        URL.revokeObjectURL(url);
        setExportMsg("Data export downloaded.");
      }
    } finally {
      setIsExporting(false);
    }
  }

  async function handleDeleteAccount() {
    if (typedDelete.trim() !== "DELETE" || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/privacy/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: "DELETE",
          anonymizePublicCharacters: anonymizePublic,
        }),
      });
      if (!res.ok) {
        setDeleteError("Could not delete account. Please try again.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Download my data</p>
          <p className="text-xs text-muted-foreground">
            Export your profile, characters, conversations, and memories as JSON
            (1 per day).
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          isLoading={isExporting}
          onClick={() => void handleExport()}
        >
          Download my data
        </Button>
      </div>

      {exportMsg && <p className="text-xs text-muted-foreground">{exportMsg}</p>}
      {exportUrl && (
        <a
          href={exportUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-xs text-primary underline"
        >
          Download JSON export
        </a>
      )}

      <div className="border-t border-border pt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-danger">Delete my account</p>
          <p className="text-xs text-muted-foreground">
            Permanently remove your account, conversations, and memories.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="danger"
          onClick={() => setDeleteOpen(true)}
        >
          Delete my account
        </Button>
      </div>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm account deletion"
        >
          <div className="w-full max-w-md rounded-card border border-border bg-surface p-4 space-y-3 shadow-xl">
            <h3 className="font-heading text-base font-semibold">
              Delete your account?
            </h3>
            <p className="text-xs text-muted-foreground">
              This permanently deletes your conversations, messages, memories,
              avatars, and private characters. Type <strong>DELETE</strong> to
              confirm.
            </p>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={anonymizePublic}
                onChange={(e) => setAnonymizePublic(e.target.checked)}
              />
              <span>
                Keep my public characters as anonymized community characters
              </span>
            </label>
            <Input
              value={typedDelete}
              onChange={(e) => setTypedDelete(e.target.value)}
              placeholder="Type DELETE"
              aria-label="Type DELETE to confirm account deletion"
            />
            {deleteError && (
              <p className="text-xs text-danger">{deleteError}</p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={typedDelete.trim() !== "DELETE"}
                isLoading={isDeleting}
                onClick={() => void handleDeleteAccount()}
              >
                Permanently delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
