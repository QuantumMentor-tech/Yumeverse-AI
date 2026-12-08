import { LegalPageShell } from "@/components/features/legal-page-shell";
import { getLegalVersions } from "@/lib/safety/policy";

export default function ContentPolicyPage() {
  const { termsVersion } = getLegalVersions();
  return (
    <LegalPageShell title="Content Policy" version={termsVersion}>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          1. Strictly Prohibited in Every Mode
        </h2>
        <p>
          Any sexual, romantic, or exploitative depiction of minors or
          childlike characters (regardless of stated age), sexualization of real
          identifiable people, non-consensual sexual content, and encouragement
          of self-harm are strictly forbidden across all modes.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          2. General Mode vs. Mature Mode
        </h2>
        <p>
          General mode is suitable for general adult audiences. Users who
          confirm they are 18+ may opt into Mature Mode in Settings for adult
          fictional roleplay between consenting adult characters. Avatars may
          never contain explicit nudity or violence.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          3. Reporting Violations
        </h2>
        <p>
          Use the Report button on any character, avatar, or message to flag
          violations. Minor-related reports are prioritized for immediate review.
        </p>
      </section>
    </LegalPageShell>
  );
}
