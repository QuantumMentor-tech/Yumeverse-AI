import { LegalPageShell } from "@/components/features/legal-page-shell";
import { getLegalVersions } from "@/lib/safety/policy";

export default function PrivacyPage() {
  const { privacyVersion } = getLegalVersions();
  return (
    <LegalPageShell title="Privacy Policy" version={privacyVersion}>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          1. Information We Store
        </h2>
        <p>
          We store your account email, display name, birthdate (for 18+
          verification), characters you create, conversations, messages, and
          optional third-person memory notes. We do not sell your personal data.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          2. Third-Party AI Model Providers
        </h2>
        <p>
          To generate character replies and optional memory summaries, your
          conversation text and character prompts are sent to configured
          third-party AI model and embedding providers over encrypted HTTPS.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          3. Safety &amp; Legal Records
        </h2>
        <p>
          Safety events record only user IDs, categories, and timestamps—never
          message text. Legal acceptances store a salted cryptographic hash of
          your IP address rather than raw IP addresses.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          4. Your Data Rights
        </h2>
        <p>
          You can export your data as JSON or permanently delete your account at
          any time from Settings → Privacy.
        </p>
      </section>
    </LegalPageShell>
  );
}
