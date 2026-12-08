"use client";

import * as React from "react";
import { Sparkles, X } from "lucide-react";
import { SCENE_PRESETS } from "@/lib/llm/scenePresets";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface ConversationEventItem {
  id: string;
  event_type: string;
  label: string;
  created_at: string;
}

interface SceneSwitcherProps {
  conversationId: string;
  activeSceneLabel: string | null;
  disabled?: boolean;
  onSceneChanged: (
    nextLabel: string | null,
    event?: ConversationEventItem | null
  ) => void;
}

export function SceneSwitcher({
  conversationId,
  activeSceneLabel,
  disabled = false,
  onSceneChanged,
}: SceneSwitcherProps) {
  const [open, setOpen] = React.useState(false);
  const [customScene, setCustomScene] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function applyScene(payload: {
    presetId?: string;
    customScene?: string;
  }) {
    if (isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/conversations/${conversationId}/scene`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => null)) as {
        scenarioOverride?: string | null;
        sceneLabel?: string;
        event?: ConversationEventItem | null;
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setError(data?.error?.message ?? "Could not update scene.");
        return;
      }

      onSceneChanged(
        data?.scenarioOverride ? (data.sceneLabel ?? "Custom scene") : null,
        data?.event ?? null
      );
      setCustomScene("");
      setOpen(false);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        {activeSceneLabel && (
          <span className="inline-flex items-center gap-1 rounded-chip border border-primary/40 bg-primary/15 px-2.5 py-1 text-xs text-foreground">
            <span className="max-w-[7rem] truncate">{activeSceneLabel}</span>
            <button
              type="button"
              disabled={disabled || isSaving}
              onClick={() => void applyScene({ presetId: "default" })}
              aria-label="Clear active scene"
              className="rounded-chip p-0.5 hover:bg-surface-2"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </span>
        )}

        <Button
          type="button"
          size="sm"
          variant="secondary"
          disabled={disabled}
          onClick={() => setOpen(true)}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Scene</span>
        </Button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Switch scene"
        >
          <Card className="w-full max-w-lg shadow-xl">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Switch scene or tone</CardTitle>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                  aria-label="Close scene switcher"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <CardDescription>
                Guide the next replies without resetting your conversation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {error && (
                <p role="alert" className="text-xs text-danger">
                  {error}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2">
                {SCENE_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    size="sm"
                    variant={
                      activeSceneLabel === preset.label
                        ? "primary"
                        : "secondary"
                    }
                    disabled={isSaving}
                    onClick={() => void applyScene({ presetId: preset.id })}
                    className="justify-start"
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>

              <div className="space-y-2 border-t border-border pt-3">
                <label
                  htmlFor="custom-scene-input"
                  className="text-xs font-medium text-foreground"
                >
                  Custom scene instruction (max 300 chars)
                </label>
                <textarea
                  id="custom-scene-input"
                  rows={2}
                  maxLength={300}
                  value={customScene}
                  onChange={(e) => setCustomScene(e.target.value)}
                  placeholder="e.g., A sudden snowstorm traps us in a mountain cabin..."
                  className="w-full rounded-md border border-border bg-surface-2 p-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={customScene.trim().length === 0}
                    isLoading={isSaving}
                    onClick={() =>
                      void applyScene({ customScene: customScene.trim() })
                    }
                  >
                    Apply custom scene
                  </Button>
                </div>
              </div>
            </CardContent>
            <CardFooter className="justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Close
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}
    </>
  );
}
