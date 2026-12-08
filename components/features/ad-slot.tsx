"use client";

import * as React from "react";

export function AdSlot({
  enabled,
  provider,
  adultModeOn = false,
  slotId,
}: {
  enabled: boolean;
  provider: string;
  adultModeOn?: boolean;
  slotId: string;
}) {
  const [consented, setConsented] = React.useState(false);

  React.useEffect(() => {
    if (!enabled || provider === "none" || adultModeOn) return;
    setConsented(document.cookie.includes("yumeverse_ad_consent=1"));
  }, [enabled, provider, adultModeOn]);

  // Never render when disabled, unconfigured, or for adult-mode viewers
  if (!enabled || !provider || provider === "none" || adultModeOn) {
    return null;
  }

  if (!consented) {
    return null;
  }

  return (
    <div
      data-ad-slot={slotId}
      data-ad-provider={provider}
      aria-label="Sponsored"
      className="mx-auto flex min-h-[90px] w-full max-w-3xl items-center justify-center rounded-card border border-border bg-surface/60 px-4 text-xs text-muted-foreground"
    >
      {/* Documented ad provider container stub */}
      <span>Sponsored slot ({provider})</span>
    </div>
  );
}
