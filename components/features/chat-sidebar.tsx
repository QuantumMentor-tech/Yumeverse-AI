"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { ConfirmDialog } from "@/components/features/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export interface ConversationListItem {
  id: string;
  character_id: string;
  title: string | null;
  updated_at: string;
  characters: {
    id: string;
    name: string;
    avatar_url: string | null;
  } | null;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export function ChatSidebarSkeleton() {
  return (
    <div className="space-y-2 p-3" aria-label="Loading conversations">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-card p-2">
          <Skeleton className="h-10 w-10 shrink-0 rounded-chip" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface ChatSidebarProps {
  conversations: ConversationListItem[];
  activeConversationId?: string;
  isLoading?: boolean;
  onDeleteConversation?: (id: string) => Promise<void>;
}

export function ChatSidebar({
  conversations,
  activeConversationId,
  isLoading = false,
  onDeleteConversation,
}: ChatSidebarProps) {
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(
    null
  );
  const [isDeleting, setIsDeleting] = React.useState(false);

  async function handleConfirmDelete() {
    if (!deleteTargetId || !onDeleteConversation) return;
    setIsDeleting(true);
    try {
      await onDeleteConversation(deleteTargetId);
    } finally {
      setIsDeleting(false);
      setDeleteTargetId(null);
    }
  }

  return (
    <aside
      aria-label="Conversations"
      className="flex h-full flex-col border-r border-border bg-surface"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-heading text-base font-semibold">Chats</h2>
        <Button asChild variant="ghost" size="sm">
          <Link href="/">
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
            Browse
          </Link>
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <ChatSidebarSkeleton />
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Pick a character to start
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/">Browse characters</Link>
            </Button>
          </div>
        ) : (
          <ul className="space-y-1 p-2">
            {conversations.map((conv) => {
              const charName = conv.characters?.name ?? "Character";
              const isActive = conv.id === activeConversationId;
              return (
                <li key={conv.id} className="group relative flex items-center">
                  <Link
                    href={`/chat/${conv.id}`}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-3 rounded-card px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isActive
                        ? "bg-surface-2 text-foreground"
                        : "text-muted-foreground hover:bg-surface-2/60 hover:text-foreground"
                    )}
                  >
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-chip">
                      <CharacterAvatar
                        name={charName}
                        avatarUrl={conv.characters?.avatar_url ?? null}
                        className="aspect-square rounded-chip"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {charName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatRelativeTime(conv.updated_at)}
                      </p>
                    </div>
                  </Link>
                  {onDeleteConversation && (
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(conv.id)}
                      aria-label={`Delete chat with ${charName}`}
                      className="mr-1 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-2 text-muted-foreground opacity-100 transition-opacity hover:text-danger focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[36px] md:min-w-[36px] md:opacity-0 md:group-hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete conversation"
        description="This will permanently delete this conversation and all its messages."
        confirmLabel="Delete"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTargetId(null)}
      />
    </aside>
  );
}
