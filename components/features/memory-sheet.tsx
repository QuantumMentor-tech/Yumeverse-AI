"use client";

import * as React from "react";
import {
  Brain,
  Edit2,
  Pin,
  PinOff,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmDialog } from "@/components/features/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface MemoryItem {
  id: string;
  content: string;
  type: string;
  importance: number;
  pinned: boolean;
  created_at: string;
}

interface MemoryState {
  memory_enabled: boolean;
  relationship_stage: string;
  mood: string;
  relationship_note: string;
}

interface MemorySheetProps {
  open: boolean;
  characterId: string;
  characterName: string;
  onClose: () => void;
}

export function MemorySheet({
  open,
  characterId,
  characterName,
  onClose,
}: MemorySheetProps) {
  const [items, setItems] = React.useState<MemoryItem[]>([]);
  const [state, setState] = React.useState<MemoryState>({
    memory_enabled: true,
    relationship_stage: "stranger",
    mood: "",
    relationship_note: "",
  });
  const [search, setSearch] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editDraft, setEditDraft] = React.useState("");
  const [deleteTarget, setDeleteTarget] = React.useState<MemoryItem | null>(
    null
  );
  const [resetOpen, setResetOpen] = React.useState(false);
  const [resetTyped, setResetTyped] = React.useState("");
  const [isMutating, setIsMutating] = React.useState(false);

  const loadMemories = React.useCallback(
    async (targetPage: number, query: string, append: boolean) => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/memories?characterId=${encodeURIComponent(characterId)}&page=${targetPage}&q=${encodeURIComponent(query)}`
        );
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json()) as {
          items: MemoryItem[];
          hasMore: boolean;
          state: MemoryState;
        };
        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setHasMore(data.hasMore);
        setState(data.state);
      } catch {
        setError("Could not load memories. Please retry.");
      } finally {
        setIsLoading(false);
      }
    },
    [characterId]
  );

  React.useEffect(() => {
    if (!open) return;
    setPage(1);
    void loadMemories(1, search, false);
  }, [open, search, loadMemories]);

  if (!open) return null;

  async function handleToggleMemory() {
    setActionError(null);
    const next = !state.memory_enabled;
    const res = await fetch(`/api/characters/${characterId}/memory-settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memoryEnabled: next }),
    });
    if (res.ok) {
      setState((prev) => ({ ...prev, memory_enabled: next }));
    } else {
      setActionError("Could not update memory setting.");
    }
  }

  async function handlePin(item: MemoryItem) {
    setActionError(null);
    const res = await fetch(`/api/memories/${item.id}/pin`, {
      method: "POST",
    });
    const data = (await res.json().catch(() => null)) as {
      memory?: { pinned: boolean };
      error?: { message?: string };
    } | null;

    if (!res.ok || !data?.memory) {
      setActionError(data?.error?.message ?? "Could not update pin.");
      return;
    }

    setItems((prev) =>
      prev.map((m) =>
        m.id === item.id ? { ...m, pinned: data.memory!.pinned } : m
      )
    );
  }

  async function handleSaveEdit(item: MemoryItem) {
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    setActionError(null);
    setIsMutating(true);
    try {
      const res = await fetch(`/api/memories/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      const data = (await res.json().catch(() => null)) as {
        memory?: MemoryItem;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.memory) {
        setActionError(data?.error?.message ?? "Could not save edit.");
        return;
      }

      setItems((prev) =>
        prev.map((m) => (m.id === item.id ? data.memory! : m))
      );
      setEditingId(null);
    } finally {
      setIsMutating(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsMutating(true);
    try {
      const res = await fetch(`/api/memories/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setItems((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      }
    } finally {
      setIsMutating(false);
      setDeleteTarget(null);
    }
  }

  async function handleResetAll() {
    if (resetTyped.trim().toUpperCase() !== "RESET") return;
    setIsMutating(true);
    try {
      const res = await fetch(
        `/api/memories?characterId=${encodeURIComponent(characterId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setItems([]);
        setState((prev) => ({
          ...prev,
          relationship_stage: "stranger",
          mood: "",
          relationship_note: "",
        }));
        setResetOpen(false);
        setResetTyped("");
      }
    } finally {
      setIsMutating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end bg-background/80 backdrop-blur-sm md:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-label={`Memory for ${characterName}`}
    >
      <div className="flex h-[85vh] w-full flex-col rounded-t-card border border-border bg-surface shadow-xl md:h-full md:max-w-md md:rounded-none md:border-l">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="font-heading text-base font-semibold">
              Memory &amp; Relationship
            </h2>
          </div>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            onClick={onClose}
            aria-label="Close memory sheet"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Relationship State */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary">
              Stage: {state.relationship_stage}
            </Badge>
            {state.mood && <Badge variant="accent">Mood: {state.mood}</Badge>}
          </div>

          {/* Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-card border border-border bg-surface-2/50 p-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">Memory on/off</p>
              <p className="text-xs text-muted-foreground">
                When off, no new memories are saved or used for {characterName}.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={state.memory_enabled}
              aria-label="Toggle memory for this character"
              onClick={() => void handleToggleMemory()}
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-chip border transition-colors",
                state.memory_enabled
                  ? "border-primary bg-primary"
                  : "border-border bg-surface"
              )}
            >
              <span
                className={cn(
                  "inline-block h-4 w-4 transform rounded-chip bg-foreground transition-transform",
                  state.memory_enabled ? "translate-x-6" : "translate-x-1"
                )}
              />
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              placeholder="Search memories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 rounded-chip"
              aria-label="Search memories"
            />
          </div>

          {actionError && (
            <p role="alert" className="text-xs text-danger">
              {actionError}
            </p>
          )}

          {/* List */}
          {isLoading && items.length === 0 ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-card" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-card border border-danger/40 p-6 text-center space-y-3">
              <p className="text-xs text-danger">{error}</p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void loadMemories(1, search, false)}
              >
                Retry
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-card border border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">
                Nothing remembered yet. Memories appear as you chat.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-card border border-border bg-surface-2/40 p-3 space-y-2"
                >
                  {editingId === item.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        maxLength={200}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        aria-label="Edit memory content"
                        className="w-full rounded-md border border-border bg-surface p-2 text-xs text-foreground"
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          isLoading={isMutating}
                          onClick={() => void handleSaveEdit(item)}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-xs leading-relaxed text-foreground">
                        {item.content}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="default" className="text-[10px]">
                            {item.type}
                          </Badge>
                          <span
                            className="flex gap-0.5"
                            aria-label={`Importance ${item.importance} of 5`}
                          >
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <span
                                key={idx}
                                className={cn(
                                  "h-1.5 w-1.5 rounded-chip",
                                  idx < item.importance
                                    ? "bg-primary"
                                    : "bg-border"
                                )}
                              />
                            ))}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handlePin(item)}
                            aria-label={
                              item.pinned ? "Unpin memory" : "Pin memory"
                            }
                            className="rounded p-1 text-muted-foreground hover:text-primary"
                          >
                            {item.pinned ? (
                              <Pin className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <PinOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditDraft(item.content);
                            }}
                            aria-label="Edit memory"
                            className="rounded p-1 text-muted-foreground hover:text-foreground"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            aria-label="Delete memory"
                            className="rounded p-1 text-muted-foreground hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          {hasMore && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="w-full"
              onClick={() => {
                const next = page + 1;
                setPage(next);
                void loadMemories(next, search, true);
              }}
            >
              Load more
            </Button>
          )}
        </div>

        {/* Footer Reset */}
        <div className="border-t border-border p-4">
          <Button
            type="button"
            size="sm"
            variant="danger"
            className="w-full"
            onClick={() => setResetOpen(true)}
          >
            Reset all memory for {characterName}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete memory?"
        description="This memory will be permanently removed."
        confirmLabel="Delete"
        variant="danger"
        isLoading={isMutating}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      {resetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm reset memories"
        >
          <div className="w-full max-w-sm rounded-card border border-border bg-surface p-4 space-y-3 shadow-xl">
            <h3 className="font-heading text-base font-semibold">
              Reset all memory?
            </h3>
            <p className="text-xs text-muted-foreground">
              Type <strong>RESET</strong> to permanently delete all memories and
              relationship state for {characterName}.
            </p>
            <Input
              value={resetTyped}
              onChange={(e) => setResetTyped(e.target.value)}
              placeholder="Type RESET"
              aria-label="Type RESET to confirm"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setResetOpen(false);
                  setResetTyped("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={resetTyped.trim().toUpperCase() !== "RESET"}
                isLoading={isMutating}
                onClick={() => void handleResetAll()}
              >
                Confirm Reset
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
