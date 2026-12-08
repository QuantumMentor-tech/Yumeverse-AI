"use client";

import * as React from "react";
import Link from "next/link";
import { Edit2, Globe, Lock, MessageSquare, Plus, Trash2 } from "lucide-react";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { ConfirmDialog } from "@/components/features/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export interface MyCharacterRow {
  id: string;
  name: string;
  tagline: string | null;
  avatar_url: string | null;
  genres: string[];
  visibility: "public" | "private";
  content_rating: "general" | "mature";
  chat_count: number;
}

export function MyCharactersList({
  initialItems,
}: {
  initialItems: MyCharacterRow[];
}) {
  const [items, setItems] = React.useState<MyCharacterRow[]>(initialItems);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] =
    React.useState<MyCharacterRow | null>(null);
  const [isMutating, setIsMutating] = React.useState(false);

  async function reload() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/characters");
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { items: MyCharacterRow[] };
      setItems(data.items);
    } catch {
      setError("Could not load your characters. Please retry.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleToggleVisibility(item: MyCharacterRow) {
    const nextVis = item.visibility === "public" ? "private" : "public";
    const res = await fetch(`/api/characters/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility: nextVis }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((c) => (c.id === item.id ? { ...c, visibility: nextVis } : c))
      );
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsMutating(true);
    try {
      const res = await fetch(`/api/characters/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setItems((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      }
    } finally {
      setIsMutating(false);
      setDeleteTarget(null);
    }
  }

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-card" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm text-danger">{error}</p>
        <Button type="button" variant="secondary" onClick={() => void reload()}>
          Retry
        </Button>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="p-12 text-center space-y-4">
        <h2 className="font-heading text-xl font-semibold">
          No characters yet
        </h2>
        <p className="text-sm text-muted-foreground">
          Bring your first original adult character to life.
        </p>
        <Button asChild>
          <Link href="/create">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create your first character
          </Link>
        </Button>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <Card key={item.id} className="overflow-hidden">
            <CardContent className="flex gap-4 p-4">
              <Link
                href={`/character/${item.id}`}
                className="h-24 w-18 shrink-0 overflow-hidden rounded-md"
              >
                <CharacterAvatar
                  name={item.name}
                  avatarUrl={item.avatar_url}
                  className="h-24 w-18 rounded-md"
                />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/character/${item.id}`}
                      className="truncate font-heading text-base font-semibold hover:underline"
                    >
                      {item.name}
                    </Link>
                    <Badge
                      variant={
                        item.content_rating === "mature" ? "accent" : "default"
                      }
                      className="text-[10px]"
                    >
                      {item.content_rating}
                    </Badge>
                  </div>
                  {item.tagline && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {item.tagline}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    {item.chat_count}
                  </span>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => void handleToggleVisibility(item)}
                      aria-label={`Toggle visibility for ${item.name}`}
                    >
                      {item.visibility === "public" ? (
                        <>
                          <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Public</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Private</span>
                        </>
                      )}
                    </Button>
                    <Button
                      asChild
                      size="icon"
                      variant="ghost"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Link href={`/character/${item.id}/edit`}>
                        <Edit2 className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Delete ${item.name}`}
                      onClick={() => setDeleteTarget(item)}
                    >
                      <Trash2
                        className="h-4 w-4 text-danger"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete character?"
        description={`"${deleteTarget?.name ?? ""}" will be removed from browse. Existing chats will keep read-only history.`}
        confirmLabel="Delete"
        variant="danger"
        isLoading={isMutating}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
