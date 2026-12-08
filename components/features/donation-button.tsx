import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DonationButton({
  donationUrl,
  size = "sm",
}: {
  donationUrl?: string;
  size?: "sm" | "default";
}) {
  if (!donationUrl || !donationUrl.trim()) return null;

  return (
    <Button asChild variant="outline" size={size}>
      <a
        href={donationUrl.trim()}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Heart className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        Support Yumeverse
      </a>
    </Button>
  );
}
