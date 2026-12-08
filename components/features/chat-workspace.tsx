"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  Brain,
  WifiOff,
} from "lucide-react";
import { UsageMeterBadge } from "@/components/features/usage-meter";
import { DonationButton } from "@/components/features/donation-button";

const MemorySheet = dynamic(
  () =>
    import("@/components/features/memory-sheet").then((m) => m.MemorySheet),
  { ssr: false }
);
import type { CharacterDetail } from "@/lib/characters/queries";
import type { CrisisResource } from "@/lib/safety/crisis-resources";
import { CharacterAvatar } from "@/components/features/character-avatar";
import { ChatComposer } from "@/components/features/chat-composer";
import {
  ChatMessage,
  type ChatMessageItem,
} from "@/components/features/chat-message";
import {
  ChatSidebar,
  type ConversationListItem,
} from "@/components/features/chat-sidebar";
import { ConfirmDialog } from "@/components/features/confirm-dialog";
import { ChatHints } from "@/components/features/chat-hints";
import {
  SceneSwitcher,
  type ConversationEventItem,
} from "@/components/features/scene-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface ChatWorkspaceProps {
  conversationId: string;
  character: CharacterDetail;
  characterDeleted?: boolean;
  matureLocked?: boolean;
  initialSceneLabel?: string | null;
  initialEvents?: ConversationEventItem[];
  initialConversations: ConversationListItem[];
  initialMessages: ChatMessageItem[];
}

export function ChatWorkspace({
  conversationId,
  character,
  characterDeleted = false,
  matureLocked = false,
  initialSceneLabel = null,
  initialEvents = [],
  initialConversations,
  initialMessages,
}: ChatWorkspaceProps) {
  const router = useRouter();
  const [conversations, setConversations] =
    React.useState<ConversationListItem[]>(initialConversations);
  const [messages, setMessages] =
    React.useState<ChatMessageItem[]>(initialMessages);
  const [events, setEvents] =
    React.useState<ConversationEventItem[]>(initialEvents);
  const [activeSceneLabel, setActiveSceneLabel] = React.useState<string | null>(
    initialSceneLabel
  );
  const [composerValue, setComposerValue] = React.useState("");
  const [isLoadingMessages, setIsLoadingMessages] = React.useState(false);

  const [isStreaming, setIsStreaming] = React.useState(false);
  const [waitingForFirstToken, setWaitingForFirstToken] = React.useState(false);
  const [streamError, setStreamError] = React.useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = React.useState<number>(0);
  const [isOffline, setIsOffline] = React.useState(false);
  const [showJumpToLatest, setShowJumpToLatest] = React.useState(false);

  const [pendingUserEdit, setPendingUserEdit] = React.useState<{
    message: ChatMessageItem;
    newContent: string;
  } | null>(null);
  const [pendingDelete, setPendingDelete] =
    React.useState<ChatMessageItem | null>(null);
  const [memorySheetOpen, setMemorySheetOpen] = React.useState(false);
  const [isMutating, setIsMutating] = React.useState(false);
  const [usageTick, setUsageTick] = React.useState(0);
  const [quotaExceeded, setQuotaExceeded] = React.useState(false);
  const [quotaResetsAt, setQuotaResetsAt] = React.useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("");
  const [visibleMessageLimit, setVisibleMessageLimit] = React.useState(80);
  const [serviceMode, setServiceMode] = React.useState<string>("normal");

  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);
  const nearBottomRef = React.useRef(true);
  const abortRef = React.useRef<AbortController | null>(null);
  const lastActionRef = React.useRef<(() => Promise<void>) | null>(null);

  React.useEffect(() => {
    setIsOffline(!navigator.onLine);
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  React.useEffect(() => {
    if (retryCountdown <= 0) return;
    const timer = setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [retryCountdown]);

  const scrollToBottom = React.useCallback((smooth = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
    nearBottomRef.current = true;
    setShowJumpToLatest(false);
  }, []);

  React.useEffect(() => {
    scrollToBottom(false);
  }, [conversationId, scrollToBottom]);

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distanceFromBottom < 120;
    nearBottomRef.current = isNear;
    setShowJumpToLatest(!isNear);
  }

  async function refreshMessages() {
    setIsLoadingMessages(true);
    try {
      const res = await fetch(
        `/api/conversations/${conversationId}/messages?limit=50`
      );
      if (res.ok) {
        const data = (await res.json()) as { items: ChatMessageItem[] };
        setMessages(data.items);
      }
    } finally {
      setIsLoadingMessages(false);
    }
  }

  async function consumeSseStream(
    response: Response,
    options: {
      mode: "append" | "continue";
      targetMessageId?: string;
    }
  ) {
    if (!response.body) {
      throw new Error("Empty response stream.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const tempId = options.targetMessageId ?? `temp-assistant-${Date.now()}`;
    let hasInsertedBubble = options.mode === "continue";

    let pendingChunk = "";
    let rafScheduled = false;

    const flushTokens = () => {
      rafScheduled = false;
      if (!pendingChunk) return;
      const chunkText = pendingChunk;
      pendingChunk = "";
      if (!hasInsertedBubble) {
        hasInsertedBubble = true;
        setMessages((prev) => [
          ...prev,
          {
            id: tempId,
            role: "assistant",
            content: chunkText,
            turn_id: tempId,
            created_at: new Date().toISOString(),
          },
        ]);
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? {
                  ...m,
                  content:
                    options.mode === "continue" &&
                    !m.content.endsWith("\n\n") &&
                    m.content ===
                      initialMessages.find((x) => x.id === tempId)?.content
                      ? `${m.content.trimEnd()}\n\n${chunkText}`
                      : `${m.content}${chunkText}`,
                }
              : m
          )
        );
      }
      if (nearBottomRef.current) {
        scrollToBottom(false);
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      let idx = buffer.indexOf("\n\n");
      while (idx !== -1) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);

        for (const line of chunk.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload) continue;

          const event = JSON.parse(payload) as
            | { type: "start"; turnId: string }
            | { type: "token"; text: string }
            | { type: "done"; messageId: string }
            | { type: "error"; code: string; message: string }
            | {
                type: "safety";
                category: string;
                message: string;
                resources?: CrisisResource[];
              };

          if (event.type === "token") {
            setWaitingForFirstToken(false);
            pendingChunk += event.text;
            if (!rafScheduled) {
              rafScheduled = true;
              if (typeof requestAnimationFrame === "function") {
                requestAnimationFrame(flushTokens);
              } else {
                flushTokens();
              }
            }
          } else if (event.type === "safety") {
            flushTokens();
            setWaitingForFirstToken(false);
            setMessages((prev) => [
              ...prev,
              {
                id: `safety-${Date.now()}`,
                role: "safety",
                content: event.message,
                turn_id: `safety-${Date.now()}`,
                created_at: new Date().toISOString(),
                safetyCategory: event.category,
                safetyResources: event.resources,
              },
            ]);
          } else if (event.type === "error") {
            flushTokens();
            setWaitingForFirstToken(false);
            setStreamError(event.message);
          } else if (event.type === "done") {
            flushTokens();
            setWaitingForFirstToken(false);
            setLiveAnnouncement(`${character.name} finished replying.`);
          }
        }

        idx = buffer.indexOf("\n\n");
      }
    }
  }

  async function sendChatMessage(content: string, existingFailedId?: string) {
    if (isStreaming || retryCountdown > 0) return;
    setStreamError(null);

    const tempUserId = existingFailedId ?? `temp-user-${Date.now()}`;
    if (existingFailedId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === existingFailedId ? { ...m, failed: false } : m
        )
      );
    } else {
      setMessages((prev) => [
        ...prev,
        {
          id: tempUserId,
          role: "user",
          content,
          turn_id: tempUserId,
          created_at: new Date().toISOString(),
        },
      ]);
      requestAnimationFrame(() => scrollToBottom(true));
    }

    lastActionRef.current = () => sendChatMessage(content, tempUserId);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setWaitingForFirstToken(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ conversationId, content }),
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("Retry-After") ?? "30");
        setRetryCountdown(Number.isFinite(retryAfter) ? retryAfter : 30);
        setMessages((prev) =>
          prev.map((m) => (m.id === tempUserId ? { ...m, failed: true } : m))
        );
        return;
      }

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { code?: string; message?: string };
        } | null;
        const msg =
          errJson?.error?.message ?? "Failed to send message. Please retry.";

        if (res.status === 422 && errJson?.error?.code === "SAFETY_BLOCKED") {
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== tempUserId),
            {
              id: `safety-${Date.now()}`,
              role: "safety",
              content: msg,
              turn_id: `safety-${Date.now()}`,
              created_at: new Date().toISOString(),
              safetyCategory: "SAFETY_BLOCKED",
            },
          ]);
          return;
        }

        setMessages((prev) =>
          prev.map((m) => (m.id === tempUserId ? { ...m, failed: true } : m))
        );
        setStreamError(msg);
        return;
      }

      await consumeSseStream(res, { mode: "append" });
      await refreshMessages();
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        await refreshMessages();
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempUserId ? { ...m, failed: true } : m))
        );
        setStreamError("Connection interrupted. Please retry.");
      }
    } finally {
      setIsStreaming(false);
      setWaitingForFirstToken(false);
      abortRef.current = null;
      setUsageTick((t) => t + 1);
    }
  }

  function handleComposerSend() {
    const trimmed = composerValue.trim();
    if (!trimmed || isStreaming) return;
    setComposerValue("");
    void sendChatMessage(trimmed);
  }

  function handleStop() {
    abortRef.current?.abort();
  }

  async function handleRegenerate(turnId: string) {
    if (isStreaming) return;
    setStreamError(null);
    lastActionRef.current = () => handleRegenerate(turnId);

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setWaitingForFirstToken(true);

    // Remove the current assistant bubble for this turn while streaming replacement
    setMessages((prev) => prev.filter((m) => m.turn_id !== turnId));

    try {
      const res = await fetch("/api/chat/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ conversationId, turnId }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setStreamError(errJson?.error?.message ?? "Failed to regenerate reply.");
        await refreshMessages();
        return;
      }

      await consumeSseStream(res, { mode: "append" });
      await refreshMessages();
    } catch {
      await refreshMessages();
    } finally {
      setIsStreaming(false);
      setWaitingForFirstToken(false);
      abortRef.current = null;
      setUsageTick((t) => t + 1);
    }
  }

  async function handleContinue() {
    const lastAssistant = [...messages]
      .reverse()
      .find((m) => m.role === "assistant");
    if (!lastAssistant || isStreaming) return;

    setStreamError(null);
    lastActionRef.current = handleContinue;

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setWaitingForFirstToken(true);

    try {
      const res = await fetch("/api/chat/continue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ conversationId }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setStreamError(errJson?.error?.message ?? "Failed to continue reply.");
        return;
      }

      await consumeSseStream(res, {
        mode: "continue",
        targetMessageId: lastAssistant.id,
      });
      await refreshMessages();
    } catch {
      await refreshMessages();
    } finally {
      setIsStreaming(false);
      setWaitingForFirstToken(false);
      abortRef.current = null;
      setUsageTick((t) => t + 1);
    }
  }

  async function handleSelectVariant(variantId: string) {
    const res = await fetch(`/api/messages/${variantId}/select`, {
      method: "PUT",
    });
    if (res.ok) {
      await refreshMessages();
    }
  }

  async function performEdit(message: ChatMessageItem, newContent: string) {
    setIsMutating(true);
    try {
      const res = await fetch(`/api/messages/${message.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newContent }),
      });
      if (res.ok) {
        await refreshMessages();
      }
    } finally {
      setIsMutating(false);
      setPendingUserEdit(null);
    }
  }

  function handleEditSave(message: ChatMessageItem, newContent: string) {
    if (message.role === "user") {
      setPendingUserEdit({ message, newContent });
    } else {
      void performEdit(message, newContent);
    }
  }

  async function performDelete() {
    if (!pendingDelete) return;
    setIsMutating(true);
    try {
      const res = await fetch(`/api/messages/${pendingDelete.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await refreshMessages();
      }
    } finally {
      setIsMutating(false);
      setPendingDelete(null);
    }
  }

  async function handleDeleteConversation(id: string) {
    const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
    if (res.ok) {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (id === conversationId) {
        router.push("/chat");
      }
    }
  }

  const lastAssistantId = [...messages]
    .reverse()
    .find((m) => m.role === "assistant")?.id;

  return (
    <div
      data-character-id={character.id}
      className="flex h-[calc(100vh-4rem)] w-full overflow-hidden bg-background"
    >
      {/* Desktop Left Sidebar */}
      <div className="hidden w-72 shrink-0 md:block">
        <ChatSidebar
          conversations={conversations}
          activeConversationId={conversationId}
          onDeleteConversation={handleDeleteConversation}
        />
      </div>

      {/* Main Chat Panel */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Chat Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Back to conversations"
            >
              <Link href="/chat">
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </Link>
            </Button>
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-chip">
              <CharacterAvatar
                name={character.name}
                avatarUrl={character.avatar_url}
                className="aspect-square rounded-chip"
              />
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-heading text-base font-semibold">
                {character.name}
              </h1>
              {character.tagline && (
                <p className="truncate text-xs text-muted-foreground">
                  {character.tagline}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <UsageMeterBadge
              refreshTick={usageTick}
              onStatusChange={(info) => {
                setQuotaExceeded(info.quotaExceeded);
                setQuotaResetsAt(info.resetsAt);
                setServiceMode(info.serviceMode);
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setMemorySheetOpen(true)}
            >
              <Brain className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Memory</span>
            </Button>
            <SceneSwitcher
              conversationId={conversationId}
              activeSceneLabel={activeSceneLabel}
              disabled={characterDeleted || isStreaming}
              onSceneChanged={(nextLabel, newEvent) => {
                setActiveSceneLabel(nextLabel);
                if (newEvent) {
                  setEvents((prev) => [...prev, newEvent]);
                }
              }}
            />
            {characterDeleted ? (
              <Badge variant="outline">Character removed</Badge>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/character/${character.id}`}>Character</Link>
              </Button>
            )}
          </div>
        </div>

        {/* Status Banners */}
        {serviceMode === "conserve" && (
          <div
            role="status"
            className="border-b border-warning/40 bg-warning/10 px-4 py-1.5 text-center text-xs text-warning"
          >
            Yumeverse is busy. Some features are temporarily limited.
          </div>
        )}

        {(serviceMode === "at_capacity" || quotaExceeded) && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-center gap-3 border-b border-danger/40 bg-danger/10 px-4 py-2 text-xs text-danger"
          >
            <span>
              {serviceMode === "at_capacity"
                ? "We've reached today's free capacity. Chats reset at 00:00 UTC."
                : `Daily message limit reached. Resets at ${
                    quotaResetsAt
                      ? new Date(quotaResetsAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "00:00 UTC"
                  }.`}
            </span>
            <DonationButton donationUrl={process.env.NEXT_PUBLIC_DONATION_URL} />
          </div>
        )}

        {characterDeleted && (
          <div
            role="status"
            className="border-b border-border bg-surface-2 px-4 py-2 text-center text-xs text-muted-foreground"
          >
            This character is unavailable. This conversation is read-only.
          </div>
        )}

        {matureLocked && !characterDeleted && (
          <div
            role="status"
            className="border-b border-accent/40 bg-accent/10 px-4 py-2 text-center text-xs text-foreground"
          >
            Turn on mature mode in{" "}
            <Link href="/settings" className="text-primary underline">
              Settings
            </Link>{" "}
            to continue.
          </div>
        )}

        {isOffline && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2 text-xs text-warning"
          >
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            <span>You are offline. Reconnect to continue chatting.</span>
          </div>
        )}

        {retryCountdown > 0 && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 border-b border-warning/40 bg-warning/10 px-4 py-2 text-xs text-warning"
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <span>
              Rate limit reached. Please wait {retryCountdown}s before sending
              another message.
            </span>
          </div>
        )}

        <ChatHints />

        {/* Messages Scroll Area */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="relative flex-1 overflow-y-auto px-4 py-6"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {messages.length > visibleMessageLimit && (
              <div className="flex justify-center">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setVisibleMessageLimit((n) => n + 80)}
                  className="min-h-[44px]"
                >
                  Show earlier messages ({messages.length - visibleMessageLimit} hidden)
                </Button>
              </div>
            )}
            {isLoadingMessages && messages.length === 0 ? (
              <div className="space-y-4" aria-label="Loading messages">
                <Skeleton className="h-16 w-3/4" />
                <Skeleton className="ml-auto h-12 w-2/3" />
                <Skeleton className="h-20 w-3/4" />
              </div>
            ) : (
              [
                ...messages.slice(-visibleMessageLimit).map((m) => ({
                  kind: "message" as const,
                  created_at: m.created_at,
                  data: m,
                })),
                ...events.map((ev) => ({
                  kind: "event" as const,
                  created_at: ev.created_at,
                  data: ev,
                })),
              ]
                .sort((a, b) => a.created_at.localeCompare(b.created_at))
                .map((entry) =>
                  entry.kind === "event" ? (
                    <div
                      key={`ev-${entry.data.id}`}
                      className="my-2 text-center text-xs text-muted-foreground"
                    >
                      <span className="rounded-chip border border-border bg-surface px-3 py-1">
                        {entry.data.label}
                      </span>
                    </div>
                  ) : (
                    <ChatMessage
                      key={entry.data.id}
                      message={entry.data}
                      characterName={character.name}
                      characterAvatarUrl={character.avatar_url}
                      isLastAssistant={entry.data.id === lastAssistantId}
                      isStreaming={isStreaming || characterDeleted}
                      onRetryFailed={(failedMsg) =>
                        void sendChatMessage(failedMsg.content, failedMsg.id)
                      }
                      onEditSave={characterDeleted ? undefined : handleEditSave}
                      onDeleteRequest={
                        characterDeleted
                          ? undefined
                          : (target) => setPendingDelete(target)
                      }
                      onRegenerate={
                        characterDeleted
                          ? undefined
                          : (turnId) => void handleRegenerate(turnId)
                      }
                      onContinue={
                        characterDeleted ? undefined : () => void handleContinue()
                      }
                      onSelectVariant={
                        characterDeleted
                          ? undefined
                          : (variantId) => void handleSelectVariant(variantId)
                      }
                    />
                  )
                )
            )}

            {waitingForFirstToken && (
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 shrink-0 overflow-hidden rounded-chip">
                  <CharacterAvatar
                    name={character.name}
                    avatarUrl={character.avatar_url}
                    className="aspect-square rounded-chip"
                  />
                </div>
                <div
                  aria-label={`${character.name} is typing`}
                  className="rounded-card border border-border bg-surface px-4 py-2.5 text-sm text-muted-foreground"
                >
                  <span className="animate-pulse">Typing...</span>
                </div>
              </div>
            )}

            {streamError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-card border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                <span>{streamError}</span>
                {lastActionRef.current && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => void lastActionRef.current?.()}
                  >
                    Retry
                  </Button>
                )}
              </div>
            )}
          </div>

          {showJumpToLatest && (
            <div className="sticky bottom-3 flex justify-center">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => scrollToBottom(true)}
                className="rounded-chip shadow-lg"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
                Jump to latest
              </Button>
            </div>
          )}
        </div>

        {/* Composer */}
        <ChatComposer
          value={composerValue}
          onChange={setComposerValue}
          onSend={handleComposerSend}
          onStop={handleStop}
          isStreaming={isStreaming}
          disabled={
            characterDeleted ||
            matureLocked ||
            quotaExceeded ||
            serviceMode === "at_capacity" ||
            isOffline ||
            retryCountdown > 0
          }
        />
      </div>

      {/* Optional Right Character Info Panel (Desktop xl+) */}
      <aside
        aria-label="Character details"
        className="hidden w-72 shrink-0 overflow-y-auto border-l border-border bg-surface p-4 xl:block"
      >
        <div className="space-y-4">
          <div className="overflow-hidden rounded-card border border-border">
            <CharacterAvatar
              name={character.name}
              avatarUrl={character.avatar_url}
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-semibold">
                {character.name}
              </h2>
              <Badge variant="primary">Age {character.age}</Badge>
            </div>
            {character.tagline && (
              <p className="text-xs text-muted-foreground">
                {character.tagline}
              </p>
            )}
          </div>
          {character.scenario && (
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Scenario
              </h3>
              <p className="text-xs leading-relaxed text-foreground/90">
                {character.scenario}
              </p>
            </div>
          )}
        </div>
      </aside>

      <ConfirmDialog
        open={Boolean(pendingUserEdit)}
        title="Edit message?"
        description="Editing your message will delete all later messages in this conversation."
        confirmLabel="Save & trim later"
        variant="danger"
        isLoading={isMutating}
        onConfirm={() => {
          if (pendingUserEdit) {
            void performEdit(
              pendingUserEdit.message,
              pendingUserEdit.newContent
            );
          }
        }}
        onCancel={() => setPendingUserEdit(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete message?"
        description="This message will be permanently removed."
        confirmLabel="Delete"
        variant="danger"
        isLoading={isMutating}
        onConfirm={() => void performDelete()}
        onCancel={() => setPendingDelete(null)}
      />

      <MemorySheet
        open={memorySheetOpen}
        characterId={character.id}
        characterName={character.name}
        onClose={() => setMemorySheetOpen(false)}
      />
    </div>
  );
}
