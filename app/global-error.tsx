"use client";

import { StatePage } from "@/components/features/state-page";
import { copy } from "@/lib/copy";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="theme-system">
      <body className="min-h-screen bg-background font-sans text-foreground">
        <StatePage
          badge="500"
          title={copy.states.errorTitle}
          description={copy.states.errorBody}
          primaryActionLabel={copy.states.errorAction}
          onPrimaryAction={reset}
          secondaryActionLabel={copy.states.notFoundAction}
          secondaryActionHref="/"
        />
      </body>
    </html>
  );
}
