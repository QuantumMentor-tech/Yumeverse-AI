import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/features/app-shell";
import { CharacterForm } from "@/components/features/character-form";

export const dynamic = "force-dynamic";

export default async function CreateCharacterPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?returnTo=/create");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <CharacterForm mode="create" />
      </div>
    </AppShell>
  );
}
