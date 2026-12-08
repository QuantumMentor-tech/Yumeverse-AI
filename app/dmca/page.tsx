import Link from "next/link";
import { LegalPageShell } from "@/components/features/legal-page-shell";
import { getLegalVersions } from "@/lib/safety/policy";
import { Button } from "@/components/ui/button";

export default function DmcaPage() {
  const { termsVersion } = getLegalVersions();
  return (
    <LegalPageShell title="DMCA Policy" version={termsVersion}>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          1. Copyright Takedown Notices
        </h2>
        <p>
          Yumeverse respects intellectual property rights. If you believe
          content on the platform infringes your copyright, you may submit a
          formal DMCA takedown notice.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="font-heading text-lg font-semibold text-foreground">
          2. Submit a Notice
        </h2>
        <Button asChild size="sm">
          <Link href="/dmca/report">Open DMCA Takedown Form</Link>
        </Button>
      </section>
    </LegalPageShell>
  );
}
