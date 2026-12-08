import Link from "next/link";
import { DonationButton } from "@/components/features/donation-button";
import { CookieConsentBanner } from "@/components/features/cookie-consent-banner";

export function Footer() {
  const donationUrl = process.env.DONATION_URL || "";
  const adsEnabled = process.env.ADS_ENABLED === "true";

  return (
    <footer className="border-t border-border bg-surface/60 py-8 pb-24 md:pb-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-sm text-muted-foreground md:flex-row">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-heading font-semibold gradient-text">
            Yumeverse
          </span>
          <span>• Adults only (18+)</span>
          <DonationButton donationUrl={donationUrl} />
        </div>

        <nav
          aria-label="Legal links"
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2"
        >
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
            href="/content-policy"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            Content Policy
          </Link>
          <Link
            href="/acceptable-use"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            Acceptable Use
          </Link>
          <Link
            href="/cookies"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            Cookies
          </Link>
          <Link
            href="/dmca"
            className="hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            DMCA
          </Link>
        </nav>
      </div>
      <CookieConsentBanner adsEnabled={adsEnabled} />
    </footer>
  );
}
