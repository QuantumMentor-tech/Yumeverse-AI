"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function AdminMfaPage() {
  const router = useRouter();
  const [qrCode, setQrCode] = React.useState<string | null>(null);
  const [factorId, setFactorId] = React.useState<string | null>(null);
  const [code, setCode] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isVerifying, setIsVerifying] = React.useState(false);

  React.useEffect(() => {
    async function initMfa() {
      setIsLoading(true);
      try {
        const supabase = createClient();
        const { data: factors } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = factors?.totp?.find(
          (f) => f.status === "verified"
        );

        if (verifiedTotp) {
          setFactorId(verifiedTotp.id);
        } else {
          const { data: enrolled, error: enrollErr } =
            await supabase.auth.mfa.enroll({
              factorType: "totp",
              friendlyName: "Yumeverse Staff TOTP",
            });
          if (enrollErr || !enrolled) {
            setError("Could not initialize MFA enrollment.");
          } else {
            setFactorId(enrolled.id);
            setQrCode(enrolled.totp.qr_code);
          }
        }
      } finally {
        setIsLoading(false);
      }
    }
    void initMfa();
  }, []);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId || isVerifying) return;
    setError(null);
    setIsVerifying(true);
    try {
      const supabase = createClient();
      const { data: challenge, error: chErr } =
        await supabase.auth.mfa.challenge({ factorId });
      if (chErr || !challenge) {
        setError("Could not start MFA challenge.");
        return;
      }

      const { error: verErr } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: code.trim(),
      });

      if (verErr) {
        setError("Invalid 6-digit code. Please try again.");
        return;
      }

      router.push("/admin/reports");
      router.refresh();
    } finally {
      setIsVerifying(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card>
        <CardHeader>
          <CardTitle>Staff MFA Verification</CardTitle>
          <CardDescription>
            An AAL2 authenticator session is required to access staff tools.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <p className="text-xs text-danger">{error}</p>}
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading MFA...</p>
          ) : (
            <>
              {qrCode && (
                <div className="flex flex-col items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrCode}
                    alt="Scan TOTP QR code"
                    className="h-44 w-44 rounded-md bg-foreground p-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    Scan with your authenticator app, then enter the 6-digit
                    code.
                  </p>
                </div>
              )}

              <form onSubmit={handleVerify} className="space-y-3">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="6-digit code"
                  aria-label="MFA verification code"
                />
                <Button
                  type="submit"
                  className="w-full"
                  isLoading={isVerifying}
                  disabled={code.trim().length !== 6}
                >
                  Verify &amp; Enter Admin
                </Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
