"use client";

import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function MatureInterstitial({
  characterId,
  children,
}: {
  characterId: string;
  children: React.ReactNode;
}) {
  const storageKey = `yumeverse_mature_ack_${characterId}`;
  const [acknowledged, setAcknowledged] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
    try {
      if (sessionStorage.getItem(storageKey) === "1") {
        setAcknowledged(true);
      }
    } catch {
      // sessionStorage unavailable
    }
  }, [storageKey]);

  if (!mounted || acknowledged) {
    return <>{children}</>;
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-accent">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <CardTitle>Mature Content Notice</CardTitle>
          </div>
          <CardDescription>
            This character may include mature themes. You&apos;re 18+ and have
            mature mode on.
          </CardDescription>
        </CardHeader>
        <CardContent />
        <CardFooter className="justify-end gap-3">
          <Button asChild variant="secondary">
            <Link href="/">Go back</Link>
          </Button>
          <Button
            type="button"
            onClick={() => {
              try {
                sessionStorage.setItem(storageKey, "1");
              } catch {
                // ignore
              }
              setAcknowledged(true);
            }}
          >
            Continue
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
