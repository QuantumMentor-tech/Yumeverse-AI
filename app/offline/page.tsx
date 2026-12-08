"use client";

import { StatePage } from "@/components/features/state-page";
import { copy } from "@/lib/copy";

export default function OfflinePage() {
  return (
    <StatePage
      badge="Offline"
      title={copy.states.offlineTitle}
      description={copy.states.offlineBody}
      primaryActionLabel={copy.states.offlineAction}
      onPrimaryAction={() => window.location.reload()}
      secondaryActionLabel={copy.states.notFoundAction}
      secondaryActionHref="/"
    />
  );
}
