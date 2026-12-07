import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/features/app-shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?returnTo=/profile");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, birthdate, created_at")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl px-4 py-8">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Profile</CardTitle>
            <CardDescription>
              Your Yumeverse account details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex justify-between border-b border-border pb-3">
              <span className="text-muted-foreground">Display name</span>
              <span className="font-medium">
                {profile?.display_name ?? "Not set"}
              </span>
            </div>
            <div className="flex justify-between border-b border-border pb-3">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Age verification</span>
              <span className="font-medium text-success">
                {profile?.birthdate ? "Verified (18+)" : "Pending"}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
