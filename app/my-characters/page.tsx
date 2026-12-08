import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/features/app-shell";
import {
  MyCharactersList,
  type MyCharacterRow,
} from "@/components/features/my-characters-list";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function MyCharactersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?returnTo=/my-characters");
  }

  const { data } = await supabase
    .from("characters")
    .select(
      "id, name, tagline, avatar_url, genres, visibility, content_rating, chat_count"
    )
    .eq("creator_id", user.id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold sm:text-3xl">
              My Characters
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage your created characters, visibility, and edits.
            </p>
          </div>
          <Button asChild>
            <Link href="/create">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create
            </Link>
          </Button>
        </div>

        <MyCharactersList initialItems={(data ?? []) as MyCharacterRow[]} />
      </div>
    </AppShell>
  );
}
