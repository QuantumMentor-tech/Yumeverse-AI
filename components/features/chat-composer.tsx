"use client";

import * as React from "react";
import { Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
}

export function ChatComposer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled = false,
}: ChatComposerProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);

  React.useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const maxHeight = 6 * 24; // ~6 lines
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [value]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming && !disabled && value.trim().length > 0) {
        onSend();
      }
    }
  }

  const charCount = value.length;
  const showCounter = charCount >= 3600;
  const overLimit = charCount > 4000;

  return (
    <div className="border-t border-border bg-surface p-3 sm:p-4">
      <div className="mx-auto flex max-w-3xl items-end gap-2">
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Write your message... (Enter to send, Shift+Enter for new line)"
            aria-label="Message composer"
            className="w-full resize-none rounded-card border border-border bg-surface-2 px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          />
          {showCounter && (
            <span
              className={`absolute bottom-1.5 right-2.5 text-[11px] ${
                overLimit ? "text-danger" : "text-muted-foreground"
              }`}
            >
              {charCount}/4000
            </span>
          )}
        </div>

        {isStreaming ? (
          <Button
            type="button"
            variant="danger"
            size="default"
            onClick={onStop}
            aria-label="Stop generating"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
            <span>Stop</span>
          </Button>
        ) : (
          <Button
            type="button"
            size="default"
            onClick={onSend}
            disabled={disabled || value.trim().length === 0 || overLimit}
            aria-label="Send message"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Send</span>
          </Button>
        )}
      </div>
    </div>
  );
}
