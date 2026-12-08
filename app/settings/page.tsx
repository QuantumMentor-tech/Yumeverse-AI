import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/features/app-shell";
import { AdultModeToggle } from "@/components/features/adult-mode-toggle";
import { DeleteAllMemoriesButton } from "@/components/features/delete-all-memories-button";
import { PrivacyRightsCard } from "@/components/features/privacy-rights-card";
import { ReplayOnboardingButton } from "@/components/features/replay-onboarding-button";
import { ThemeSelector } from "@/components/features/theme-toggle";
import { UsageSettingsCard } from "@/components/features/usage-meter";
import { Button } from "@/components/ui/button";
import { getContentPolicy } from "@/lib/safety/policy";
import { getUserUsageSummary } from "@/lib/usage/quota";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?returnTo=/settings");
  }

  const [{ data: profile }, policy] = await Promise.all([
    supabase
      .from("profiles")
      .select("adult_mode")
      .eq("id", user.id)
      .maybeSingle(),
    getContentPolicy(user.id),
  ]);
  const usageSummary = await getUserUsageSummary(user.id, policy.role);
  const donationUrl = process.env.DONATION_URL || "";

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Appearance</CardTitle>
            <CardDescription>
              Choose System, Dark, or Light theme for this device.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ThemeSelector />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Mature content</CardTitle>
            <CardDescription>
              Control whether mature roleplay themes are enabled for your
              account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <AdultModeToggle initialValue={Boolean(profile?.adult_mode)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Memory</CardTitle>
            <CardDescription>
              Yumeverse stores short third-person notes about your story and
              preferences so characters remember you across conversations.
              Sensitive personal data is automatically filtered out.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteAllMemoriesButton />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Usage</CardTitle>
            <CardDescription>
              Your daily free-tier limits reset at 00:00 UTC.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UsageSettingsCard
              initialUsage={usageSummary}
              donationUrl={donationUrl}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Privacy</CardTitle>
            <CardDescription>
              Export a copy of your data or permanently delete your account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Help &amp; Onboarding</CardTitle>
            <CardDescription>
              Revisit your favorite genre picks or read answers to common questions.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            <ReplayOnboardingButton />
            <Button asChild variant="secondary" className="min-h-[44px]">
              <Link href="/help">Open Help &amp; FAQ</Link>
            </Button>
          </CardContent>
        </Card>

        <PrivacyRightsCard />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
