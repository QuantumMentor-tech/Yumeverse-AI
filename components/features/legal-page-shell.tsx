import { AppShell } from "@/components/features/app-shell";
import { Badge } from "@/components/ui/badge";

export function LegalPageShell({
  title,
  version,
  children,
}: {
  title: string;
  version: string;
  children: React.ReactNode;
}) {
  const isNonProd = process.env.NODE_ENV !== "production";

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        {isNonProd && (
          <div
            role="note"
            className="rounded-card border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs font-medium text-warning"
          >
            DRAFT: needs review by a lawyer before launch.
          </div>
        )}

        <div className="space-y-2 border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">Version {version}</Badge>
            <span className="text-xs text-muted-foreground">
              Last updated: {version}
            </span>
          </div>
          <h1 className="font-heading text-3xl font-bold">{title}</h1>
        </div>

        <article className="space-y-5 text-sm leading-relaxed text-muted-foreground">
          {children}
        </article>
      </div>
    </AppShell>
  );
}
