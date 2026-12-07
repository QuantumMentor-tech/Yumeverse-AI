import { AppShell } from "@/components/features/app-shell";
import { Badge } from "@/components/ui/badge";

export default function PrivacyPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <div className="space-y-2">
          <Badge variant="accent">Pending Legal Review</Badge>
          <h1 className="font-heading text-3xl font-bold">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">
            Draft placeholder for legal review prior to public launch.
          </p>
        </div>
        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            1. Data We Collect
          </h2>
          <p>
            We store your account email, display name, and birthdate solely to
            authenticate your session and verify 18+ eligibility.
          </p>
          <h2 className="font-heading text-lg font-semibold text-foreground">
            2. Session Cookies
          </h2>
          <p>
            Authentication state is managed via secure HTTP cookies. We do not
            sell your personal data.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
