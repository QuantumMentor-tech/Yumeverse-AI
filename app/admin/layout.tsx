import Link from "next/link";
import { notFound } from "next/navigation";
import { getStaffContext } from "@/lib/admin/auth";
import { getServiceMode } from "@/lib/usage/budget";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await getStaffContext({ skipMfaCheck: true });
  if (!staff) {
    notFound();
  }

  const isAdmin = staff.role === "admin";
  const serviceMode = await getServiceMode();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {serviceMode !== "normal" && (
        <div
          role="alert"
          className="border-b border-warning/40 bg-warning/15 px-4 py-2 text-center text-xs font-medium text-warning"
        >
          Alert: Service mode is currently <strong>{serviceMode}</strong>.
        </div>
      )}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link
              href="/admin/reports"
              className="font-heading text-lg font-bold gradient-text"
            >
              Yumeverse Staff
            </Link>
            <nav
              aria-label="Admin navigation"
              className="flex flex-wrap items-center gap-3 text-sm"
            >
              <Link
                href="/admin/reports"
                className="text-muted-foreground hover:text-foreground"
              >
                Reports
              </Link>
              <Link
                href="/admin/characters"
                className="text-muted-foreground hover:text-foreground"
              >
                Characters
              </Link>
              <Link
                href="/admin/images"
                className="text-muted-foreground hover:text-foreground"
              >
                Images
              </Link>
              {isAdmin && (
                <>
                  <Link
                    href="/admin/users"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Users
                  </Link>
                  <Link
                    href="/admin/escalations"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Escalations
                  </Link>
                  <Link
                    href="/admin/safety"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Safety
                  </Link>
                  <Link
                    href="/admin/usage"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Usage
                  </Link>
                  <Link
                    href="/admin/audit"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Audit
                  </Link>
                </>
              )}
            </nav>
          </div>

          <Link
            href="/"
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Back to app
          </Link>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}
