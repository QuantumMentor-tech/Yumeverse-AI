import { LegalPageShell } from "@/components/features/legal-page-shell";
import { getLegalVersions } from "@/lib/safety/policy";

export default function CookiesPage() {
  const { privacyVersion } = getLegalVersions();
  return (
    <LegalPageShell title="Cookie Notice" version={privacyVersion}>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          1. Essential Session Cookies
        </h2>
        <p>
          Yumeverse uses strictly necessary HTTP cookies managed by Supabase Auth
          to keep you signed in securely. We do not use advertising trackers or
          third-party analytics cookies.
        </p>
      </section>
    </LegalPageShell>
  );
}
