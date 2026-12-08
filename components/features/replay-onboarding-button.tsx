"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copy } from "@/lib/copy";

export function ReplayOnboardingButton() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  async function handleReplay() {
    setLoading(true);
    try {
      await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      onClick={handleReplay}
      disabled={loading}
      className="min-h-[44px] gap-2"
    >
      <RotateCcw className="h-4 w-4" aria-hidden="true" />
      <span>{loading ? "Opening..." : copy.onboarding.replayLabel}</span>
    </Button>
  );
}
