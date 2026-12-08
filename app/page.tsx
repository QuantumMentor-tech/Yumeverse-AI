import { createClient } from "@/lib/supabase/server";
import { getContentPolicy } from "@/lib/safety/policy";
import { getCachedBrowse, setCachedBrowse } from "@/lib/characters/cache";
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

  let adultMode = false;
  let preferredGenres: string[] = [];
  let onboardingCompleted = true;
  let isNewUser = false;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const [policy, profileRes, convRes] = await Promise.all([
        getContentPolicy(user?.id ?? null),
        user
          ? supabase
              .from("profiles")
              .select("preferred_genres, onboarding_completed_at")
              .eq("id", user.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        user
          ? supabase
              .from("conversations")
              .select("id", { count: "exact", head: true })
              .eq("user_id", user.id)
          : Promise.resolve({ count: 0 }),
      ]);
      adultMode = policy.canViewMature;
      if (user && profileRes.data) {
        preferredGenres = Array.isArray(profileRes.data.preferred_genres)
          ? profileRes.data.preferred_genres
          : [];
        onboardingCompleted = Boolean(profileRes.data.onboarding_completed_at);
      }
      if (user) {
        isNewUser = (convRes.count ?? 0) === 0;
      }

      const browseParams = {
        search: initialSearch,
        sort: "popular" as const,
        limit: 8,
        adultMode,
      };
      const cachedBrowse = await getCachedBrowse(browseParams);
      if (cachedBrowse) {
        initialBrowseData = cachedBrowse;
      } else {
        initialBrowseData = await fetchCharacters(supabase, browseParams);
        await setCachedBrowse(browseParams, initialBrowseData);
      }

      if (!user) {
        const featParams = {
          sort: "popular" as const,
          limit: 6,
          adultMode: false,
        };
        const cachedFeatured = await getCachedBrowse(featParams);
        if (cachedFeatured) {
          featuredCharacters = cachedFeatured.items;
        } else {
          const featuredRes = await fetchCharacters(supabase, featParams);
          featuredCharacters = featuredRes.items;
          await setCachedBrowse(featParams, featuredRes);
        }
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
          adultMode={adultMode}
          preferredGenres={preferredGenres}
          onboardingCompleted={onboardingCompleted}
          isNewUser={isNewUser}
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
