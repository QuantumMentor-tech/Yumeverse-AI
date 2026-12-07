import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border bg-surface/60 py-8 pb-24 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row">
        <div className="flex items-center gap-3">
          <span className="font-heading font-semibold gradient-text">
            Yumeverse
          </span>
          <span>• Adults only (18+)</span>
        </div>

        <nav aria-label="Legal links" className="flex items-center gap-6">
          <Link
            href="/terms"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            Terms
          </Link>
          <Link
            href="/privacy"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            Privacy
          </Link>
          <Link
            href="/dmca"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            DMCA
          </Link>
        </nav>
      </div>
    </footer>
  );
}
