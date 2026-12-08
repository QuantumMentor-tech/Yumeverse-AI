"use client";

import * as React from "react";
import {
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit2,
  FastForward,
  MoreHorizontal,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { Button } from "@/components/ui/button";
import type { CrisisResource } from "@/lib/safety/crisis-resources";
import { cn } from "@/lib/utils";

export interface MessageVariant {
  id: string;
  content: string;
  is_selected: boolean;
  created_at: string;
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant" | "safety";
  content: string;
  turn_id: string;
  created_at: string;
  variantCount?: number;
  variantIndex?: number;
  variants?: MessageVariant[];
  metadata?: { memoryIds?: string[] } | null;
  failed?: boolean;
  safetyCategory?: string;
  safetyResources?: CrisisResource[];
}

function renderFormattedText(content: string): React.ReactNode[] {
  const parts = content.split(/(\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-muted-foreground">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface ChatMessageProps {
  message: ChatMessageItem;
  characterName: string;
  characterAvatarUrl: string | null;
  isLastAssistant: boolean;
  isStreaming: boolean;
  onRetryFailed?: (message: ChatMessageItem) => void;
  onEditSave?: (message: ChatMessageItem, newContent: string) => void;
  onDeleteRequest?: (message: ChatMessageItem) => void;
  onRegenerate?: (turnId: string) => void;
  onContinue?: () => void;
  onSelectVariant?: (variantId: string) => void;
}

export function ChatMessage({
  message,
  characterName,
  characterAvatarUrl,
  isLastAssistant,
  isStreaming,
  onRetryFailed,
  onEditSave,
  onDeleteRequest,
  onRegenerate,
  onContinue,
  onSelectVariant,
}: ChatMessageProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(message.content);
  const [copied, setCopied] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [memoryPopoverOpen, setMemoryPopoverOpen] = React.useState(false);
  const [usedMemories, setUsedMemories] = React.useState<
    Array<{ id: string; content: string }>
  >([]);
  const longPressTimer = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  if (message.role === "safety") {
    return (
      <div
        role="status"
        className="mx-auto my-3 w-full max-w-xl rounded-card border border-warning/40 bg-surface p-4 text-sm text-foreground shadow-sm"
      >
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-warning"
            aria-hidden="true"
          />
          <div className="space-y-2">
            <p className="font-medium text-foreground">{message.content}</p>
            {message.safetyResources && message.safetyResources.length > 0 && (
              <ul className="space-y-1.5 border-t border-border pt-2 text-xs text-muted-foreground">
                {message.safetyResources.map((res) => (
                  <li key={res.label}>
                    <span className="font-semibold text-foreground">
                      {res.label}:
                    </span>{" "}
                    {res.description}{" "}
                    {res.url && (
                      <a
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline"
                      >
                        {res.url}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  const isUser = message.role === "user";
  const variants = message.variants ?? [];
  const variantCount = message.variantCount ?? 1;
  const variantIndex = message.variantIndex ?? 0;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleTouchStart() {
    longPressTimer.current = setTimeout(() => {
      setMobileMenuOpen(true);
    }, 450);
  }

  function handleTouchEnd() {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function handleSaveEdit() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setIsEditing(false);
    onEditSave?.(message, trimmed);
  }

  return (
    <div
      className={cn(
        "group flex w-full gap-2.5",
        isUser ? "justify-end" : "justify-start"
      )}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {!isUser && (
        <div className="mt-1 h-8 w-8 shrink-0 overflow-hidden rounded-chip">
          <CharacterAvatar
            name={characterName}
            avatarUrl={characterAvatarUrl}
            className="aspect-square rounded-chip"
          />
        </div>
      )}

      <div
        className={cn(
          "flex max-w-[85%] flex-col gap-1 sm:max-w-[75%]",
          isUser ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "w-full rounded-card px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
            isUser
              ? "bg-brand-gradient text-foreground"
              : "border border-border bg-surface text-foreground",
            message.failed && "border-danger/60"
          )}
        >
          {isEditing ? (
            <div className="space-y-2 min-w-[220px]">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={3}
                aria-label="Edit message"
                className="w-full rounded-md border border-border bg-background p-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={handleSaveEdit}>
                  Save
                </Button>
              </div>
            </div>
          ) : (
            renderFormattedText(message.content)
          )}
        </div>

        {message.failed && onRetryFailed && (
          <div className="flex items-center gap-2 text-xs text-danger">
            <span>Failed to send</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onRetryFailed(message)}
            >
              Retry
            </Button>
          </div>
        )}

        {!isEditing && !message.failed && (
          <div className="flex flex-wrap items-center gap-1">
            {!isUser &&
              message.metadata?.memoryIds &&
              message.metadata.memoryIds.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={async () => {
                      const next = !memoryPopoverOpen;
                      setMemoryPopoverOpen(next);
                      if (next && usedMemories.length === 0) {
                        const convCharId =
                          document
                            .querySelector("[data-character-id]")
                            ?.getAttribute("data-character-id") ?? "";
                        if (convCharId) {
                          const res = await fetch(
                            `/api/memories?characterId=${encodeURIComponent(convCharId)}`
                          );
                          if (res.ok) {
                            const data = (await res.json()) as {
                              items: Array<{ id: string; content: string }>;
                            };
                            const idSet = new Set(
                              message.metadata?.memoryIds ?? []
                            );
                            setUsedMemories(
                              data.items.filter((m) => idSet.has(m.id))
                            );
                          }
                        }
                      }
                    }}
                    aria-label="Memories used for this reply"
                    title="Memories used for this reply"
                    className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-primary hover:bg-surface-2"
                  >
                    <Brain className="h-3 w-3" aria-hidden="true" />
                    <span>{message.metadata.memoryIds.length}</span>
                  </button>
                  {memoryPopoverOpen && (
                    <div className="absolute left-0 top-7 z-30 w-64 rounded-card border border-border bg-surface p-2.5 text-xs shadow-lg space-y-1">
                      <p className="font-semibold text-foreground">
                        Memories used
                      </p>
                      {usedMemories.length > 0 ? (
                        <ul className="space-y-1 text-muted-foreground">
                          {usedMemories.map((m) => (
                            <li key={m.id}>• {m.content}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-muted-foreground">
                          {message.metadata.memoryIds.length} memory note(s)
                          referenced.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

            {!isUser && variantCount > 1 && onSelectVariant && (
              <div className="mr-1 inline-flex items-center gap-1 rounded-chip border border-border bg-surface px-1.5 py-0.5 text-xs text-muted-foreground">
                <button
                  type="button"
                  disabled={variantIndex <= 0 || isStreaming}
                  onClick={() => {
                    const prev = variants[variantIndex - 1];
                    if (prev) onSelectVariant(prev.id);
                  }}
                  aria-label="Previous reply variant"
                  className="p-0.5 hover:text-foreground disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span>
                  {variantIndex + 1}/{variantCount}
                </span>
                <button
                  type="button"
                  disabled={variantIndex >= variantCount - 1 || isStreaming}
                  onClick={() => {
                    const next = variants[variantIndex + 1];
                    if (next) onSelectVariant(next.id);
                  }}
                  aria-label="Next reply variant"
                  className="p-0.5 hover:text-foreground disabled:opacity-40"
                >
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Message actions"
              className="rounded p-1 text-muted-foreground hover:text-foreground md:hidden"
            >
              <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <div
              className={cn(
                "items-center gap-1 transition-opacity",
                mobileMenuOpen
                  ? "flex"
                  : "hidden md:flex md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100"
              )}
            >
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy message"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[32px] md:min-w-[32px]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {onEditSave && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => {
                    setDraft(message.content);
                    setIsEditing(true);
                  }}
                  aria-label="Edit message"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-surface-2 hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[32px] md:min-w-[32px]"
                >
                  <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              {onDeleteRequest && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => onDeleteRequest(message)}
                  aria-label="Delete message"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-surface-2 hover:text-danger disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[32px] md:min-w-[32px]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              {!isUser && isLastAssistant && onRegenerate && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() => onRegenerate(message.turn_id)}
                  aria-label="Regenerate reply"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded px-2.5 py-1 text-xs text-muted-foreground hover:bg-surface-2 hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[32px]"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Regenerate</span>
                </button>
              )}

              {!isUser && isLastAssistant && onContinue && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={onContinue}
                  aria-label="Continue reply"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded px-2.5 py-1 text-xs text-muted-foreground hover:bg-surface-2 hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:min-h-[32px]"
                >
                  <FastForward className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Continue</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
