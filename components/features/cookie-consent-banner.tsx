"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

export function CookieConsentBanner({ adsEnabled }: { adsEnabled: boolean }) {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    if (!adsEnabled) return;
    const decided =
      document.cookie.includes("yumeverse_ad_consent=1") ||
      document.cookie.includes("yumeverse_ad_consent=0");
    if (!decided) setVisible(true);
  }, [adsEnabled]);

  if (!adsEnabled || !visible) return null;

  function setChoice(allow: boolean) {
    document.cookie = `yumeverse_ad_consent=${allow ? "1" : "0"}; path=/; max-age=31536000; SameSite=Lax`;
    setVisible(false);
    window.location.reload();
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-2xl rounded-card border border-border bg-surface p-4 shadow-xl md:bottom-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <p className="text-muted-foreground">
          We use optional ad cookies to keep Yumeverse free. Essential session
          cookies are always active.
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setChoice(false)}
          >
            Decline ads
          </Button>
          <Button type="button" size="sm" onClick={() => setChoice(true)}>
            Accept
          </Button>
        </div>
      </div>
    </div>
  );
}
