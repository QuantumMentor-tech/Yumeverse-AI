"use client";

import * as React from "react";
import { StatePage } from "@/components/features/state-page";
import { copy } from "@/lib/copy";
import { reportErrorClient } from "@/lib/monitoring/error-reporter-client";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    reportErrorClient(error, { digest: error.digest, boundary: "admin" });
  }, [error]);

  return (
    <StatePage
      badge="Admin error"
      title={copy.states.errorTitle}
      description={copy.states.errorBody}
      primaryActionLabel={copy.states.errorAction}
      onPrimaryAction={reset}
      secondaryActionLabel="Back to admin"
      secondaryActionHref="/admin/reports"
    />
  );
}
