import { LegalPageShell } from "@/components/features/legal-page-shell";
import { getLegalVersions } from "@/lib/safety/policy";

export default function AcceptableUsePage() {
  const { termsVersion } = getLegalVersions();
  return (
    <LegalPageShell title="Acceptable Use Policy" version={termsVersion}>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          1. Platform Integrity
        </h2>
        <p>
          Do not attempt to bypass age checks, safety filters, rate limits, or
          access controls, and do not use automated scraping or credential
          stuffing against Yumeverse.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          2. Enforcement
        </h2>
        <p>
          Violations may result in content removal, temporary suspension, or
          permanent account termination. Restricted users may submit an appeal
          via the Appeals page.
        </p>
      </section>
    </LegalPageShell>
  );
}
