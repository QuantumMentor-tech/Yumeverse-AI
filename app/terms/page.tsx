import { AppShell } from "@/components/features/app-shell";
import { Badge } from "@/components/ui/badge";

export default function TermsPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <div className="space-y-2">
          <Badge variant="accent">Pending Legal Review</Badge>
          <h1 className="font-heading text-3xl font-bold">Terms of Service</h1>
          <p className="text-sm text-muted-foreground">
            Draft placeholder for legal review prior to public launch.
          </p>
        </div>
        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            1. Eligibility (18+ Only)
          </h2>
          <p>
            Yumeverse is strictly for adults aged 18 years or older. By
            creating an account, you confirm that you meet the minimum age
            requirement in your jurisdiction.
          </p>
          <h2 className="font-heading text-lg font-semibold text-foreground">
            2. Acceptable Use
          </h2>
          <p>
            All characters and conversations on Yumeverse are fictional AI
            simulations. Users must comply with applicable laws and platform
            safety rules.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
