"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { MessageSquare } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";

interface StartChatButtonProps extends Omit<ButtonProps, "onClick"> {
  characterId: string;
  label?: string;
}

export function StartChatButton({
  characterId,
  label = "Chat",
  className,
  size = "lg",
  variant = "default",
  ...props
}: StartChatButtonProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleStartChat(e: React.MouseEvent<HTMLButtonElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (isLoading) return;

    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId }),
      });

      if (res.status === 401) {
        router.push(
          `/login?returnTo=${encodeURIComponent(`/character/${characterId}`)}`
        );
        return;
      }

      if (!res.ok) {
        setError("Could not start chat. Please try again.");
        return;
      }

      const data = (await res.json()) as { conversation: { id: string } };
      router.push(`/chat/${data.conversation.id}`);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        size={size}
        variant={variant}
        className={className}
        isLoading={isLoading}
        onClick={handleStartChat}
        {...props}
      >
        <MessageSquare className="h-4 w-4" aria-hidden="true" />
        {label}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
