"use client";

import * as React from "react";
import { Lightbulb, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";

const HINTS_STORAGE_KEY = "yume_chat_hints_dismissed_v1";

const HINT_STEPS = [
  { id: "scene", text: copy.hints.scene },
  { id: "memory", text: copy.hints.memory },
  { id: "actions", text: copy.hints.actions },
] as const;

export function ChatHints() {
  const [stepIdx, setStepIdx] = React.useState<number | null>(null);

  React.useEffect(() => {
    try {
      const done = window.localStorage.getItem(HINTS_STORAGE_KEY);
      if (!done) {
        setStepIdx(0);
      }
    } catch {
      // ignore storage failure
    }
  }, []);

  if (stepIdx === null || stepIdx >= HINT_STEPS.length) {
    return null;
  }

  const current = HINT_STEPS[stepIdx];
  if (!current) return null;

  function dismissAll() {
    try {
      window.localStorage.setItem(HINTS_STORAGE_KEY, "1");
    } catch {
      // ignore
    }
    setStepIdx(null);
  }

  function nextHint() {
    if (stepIdx === null) return;
    if (stepIdx + 1 >= HINT_STEPS.length) {
      dismissAll();
    } else {
      setStepIdx(stepIdx + 1);
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-4 mt-2 flex items-center justify-between gap-3 rounded-card border border-primary/40 bg-surface-2 px-3 py-2 text-xs text-foreground"
    >
      <div className="flex items-center gap-2">
        <Lightbulb className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <strong className="font-semibold">
            Tip {stepIdx + 1}/{HINT_STEPS.length}:
          </strong>{" "}
          {current.text}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={nextHint}
          className="min-h-[36px] text-xs"
        >
          {stepIdx + 1 < HINT_STEPS.length ? "Next tip" : copy.hints.dismiss}
        </Button>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={dismissAll}
          aria-label="Dismiss chat tips"
          className="h-9 w-9"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
