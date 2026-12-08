"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DmcaReportPage() {
  const [claimantName, setClaimantName] = React.useState("");
  const [claimantEmail, setClaimantEmail] = React.useState("");
  const [workDescription, setWorkDescription] = React.useState("");
  const [infringingUrl, setInfringingUrl] = React.useState("");
  const [goodFaith, setGoodFaith] = React.useState(false);
  const [accuracy, setAccuracy] = React.useState(false);
  const [signature, setSignature] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [referenceId, setReferenceId] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/dmca", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claimantName,
          claimantEmail,
          workDescription,
          infringingUrl,
          statementGoodFaith: goodFaith,
          statementAccuracy: accuracy,
          signature,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        id?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok || !data?.id) {
        setError(data?.error?.message ?? "Could not submit DMCA notice.");
        return;
      }
      setReferenceId(data.id);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>DMCA Takedown Request</CardTitle>
          <CardDescription>
            Submit a copyright infringement notice under 17 U.S.C. § 512.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && <p className="text-xs text-danger">{error}</p>}
            {referenceId ? (
              <div className="rounded-md border border-success/40 bg-success/10 p-4 text-sm text-success">
                DMCA notice submitted. Reference ID: <strong>{referenceId}</strong>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="dmca-name">Full legal name</Label>
                  <Input
                    id="dmca-name"
                    required
                    value={claimantName}
                    onChange={(e) => setClaimantName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dmca-email">Email</Label>
                  <Input
                    id="dmca-email"
                    type="email"
                    required
                    value={claimantEmail}
                    onChange={(e) => setClaimantEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dmca-url">Infringing URL</Label>
                  <Input
                    id="dmca-url"
                    type="url"
                    required
                    placeholder="https://..."
                    value={infringingUrl}
                    onChange={(e) => setInfringingUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dmca-desc">
                    Description of copyrighted work
                  </Label>
                  <textarea
                    id="dmca-desc"
                    rows={4}
                    required
                    value={workDescription}
                    onChange={(e) => setWorkDescription(e.target.value)}
                    className="w-full rounded-md border border-border bg-surface-2 p-2.5 text-sm text-foreground"
                  />
                </div>
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={goodFaith}
                    onChange={(e) => setGoodFaith(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I have a good-faith belief that use of the material is not
                    authorized by the copyright owner, its agent, or the law.
                  </span>
                </label>
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={accuracy}
                    onChange={(e) => setAccuracy(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    Under penalty of perjury, the information in this notice is
                    accurate and I am authorized to act on behalf of the owner.
                  </span>
                </label>
                <div className="space-y-1.5">
                  <Label htmlFor="dmca-sig">Electronic signature</Label>
                  <Input
                    id="dmca-sig"
                    required
                    placeholder="Type your full name"
                    value={signature}
                    onChange={(e) => setSignature(e.target.value)}
                  />
                </div>
              </>
            )}
          </CardContent>
          <CardFooter className="justify-between">
            <Button asChild variant="ghost" size="sm">
              <Link href="/dmca">Back</Link>
            </Button>
            {!referenceId && (
              <Button type="submit" size="sm" isLoading={isSubmitting}>
                Submit DMCA notice
              </Button>
            )}
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
