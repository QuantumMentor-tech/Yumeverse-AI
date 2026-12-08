import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getContentPolicy } from "@/lib/safety/policy";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AccountRestrictedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const policy = await getContentPolicy(user.id);
  if (policy.status === "active") {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            <CardTitle>
              {policy.status === "banned"
                ? "Account Banned"
                : "Account Suspended"}
            </CardTitle>
          </div>
          <CardDescription>
            Your access to Yumeverse has been restricted.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {policy.statusReason && (
            <p>
              <span className="text-muted-foreground">Reason:</span>{" "}
              {policy.statusReason}
            </p>
          )}
          {policy.status === "suspended" && policy.statusUntil && (
            <p>
              <span className="text-muted-foreground">Until:</span>{" "}
              {new Date(policy.statusUntil).toLocaleString()}
            </p>
          )}
        </CardContent>
        <CardFooter className="justify-between gap-2">
          <form action="/logout" method="post">
            <Button type="submit" variant="secondary" size="sm">
              Log out
            </Button>
          </form>
          <Button asChild size="sm">
            <Link href="/appeals">Submit appeal</Link>
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
