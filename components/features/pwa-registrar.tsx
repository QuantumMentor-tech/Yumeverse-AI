"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __yumeInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export async function clearPwaCachesOnLogout(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    navigator.serviceWorker?.controller?.postMessage({
      type: "CLEAR_ALL_CACHES",
    });
    if ("caches" in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // ignore
  }
}

export function PwaRegistrar() {
  const [waitingWorker, setWaitingWorker] =
    React.useState<ServiceWorker | null>(null);

  React.useEffect(() => {
    function onBeforeInstall(e: Event) {
      e.preventDefault();
      window.__yumeInstallPrompt = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new CustomEvent("yume:install-available"));
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
          }
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                setWaitingWorker(installing);
              }
            });
          });
        })
        .catch(() => {
          // ignore SW registration failures
        });
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  if (!waitingWorker) return null;

  function applyUpdate() {
    waitingWorker?.postMessage({ type: "SKIP_WAITING" });
    window.location.reload();
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 right-4 z-50 flex items-center gap-3 rounded-card border border-primary/50 bg-surface px-4 py-3 text-sm shadow-lg md:bottom-4"
    >
      <span className="text-foreground">Update available</span>
      <Button
        type="button"
        size="sm"
        onClick={applyUpdate}
        className="min-h-[36px] gap-1.5"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Refresh</span>
      </Button>
    </div>
  );
}
