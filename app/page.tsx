import { createClient } from "@/lib/supabase/server";
import {
  fetchCharacters,
  type CharacterPageResult,
  type CharacterSummary,
} from "@/lib/characters/queries";
import { AppShell, getNavUser } from "@/components/features/app-shell";
import { HomeBrowse } from "@/components/features/home-browse";
import { LandingPage } from "@/components/features/landing-page";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams?: { q?: string };
}) {
  const initialSearch = searchParams?.q ?? "";
  const user = await getNavUser();

  let initialBrowseData: CharacterPageResult = {
    items: [],
    nextCursor: null,
    hasMore: false,
  };
  let featuredCharacters: CharacterSummary[] = [];

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      initialBrowseData = await fetchCharacters(supabase, {
        search: initialSearch,
        sort: "popular",
        limit: 8,
      });

      if (!user) {
        const featuredRes = await fetchCharacters(supabase, {
          sort: "popular",
          limit: 6,
        });
        featuredCharacters = featuredRes.items;
      }
    } catch {
      // Handled gracefully by empty/error states in client grid
    }
  }

  return (
    <AppShell initialSearch={initialSearch}>
      {user ? (
        <HomeBrowse
          displayName={user.displayName}
          initialData={initialBrowseData}
          initialSearch={initialSearch}
        />
      ) : (
        <LandingPage
          featuredCharacters={featuredCharacters}
          initialBrowseData={initialBrowseData}
          initialSearch={initialSearch}
        />
      )}
    </AppShell>
  );
}
