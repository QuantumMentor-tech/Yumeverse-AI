import { AppShell } from "@/components/features/app-shell";
import { Badge } from "@/components/ui/badge";

export default function DmcaPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <div className="space-y-2">
          <Badge variant="accent">Pending Legal Review</Badge>
          <h1 className="font-heading text-3xl font-bold">DMCA Policy</h1>
          <p className="text-sm text-muted-foreground">
            Draft placeholder for legal review prior to public launch.
          </p>
        </div>
        <section className="space-y-3 text-sm leading-relaxed text-muted-foreground">
          <h2 className="font-heading text-lg font-semibold text-foreground">
            1. Copyright Takedown Requests
          </h2>
          <p>
            Yumeverse respects intellectual property rights. If you believe
            content on the platform infringes your copyright, please submit a
            written notice to our designated agent.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
