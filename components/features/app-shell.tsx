import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/features/header";
import { Footer } from "@/components/features/footer";
import { MobileNav } from "@/components/features/mobile-nav";
import type { NavUser } from "@/components/features/user-menu";

export async function getNavUser(): Promise<NavUser | null> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name")
      .eq("id", user.id)
      .maybeSingle();

    const displayName =
      profile?.display_name ||
      user.email?.split("@")[0] ||
      "Adventurer";

    return {
      id: user.id,
      email: user.email,
      displayName,
    };
  } catch {
    return null;
  }
}

export async function AppShell({
  children,
  initialSearch,
}: {
  children: React.ReactNode;
  initialSearch?: string;
}) {
  const user = await getNavUser();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header user={user} initialSearch={initialSearch} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <MobileNav isAuthenticated={Boolean(user)} />
    </div>
  );
}
