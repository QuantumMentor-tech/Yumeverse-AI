import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/features/header";
import { Footer } from "@/components/features/footer";
import { MobileNav } from "@/components/features/mobile-nav";
import { WarningBanner } from "@/components/features/warning-banner";
import type { NavUser } from "@/components/features/user-menu";

export interface NavUserWithWarning extends NavUser {
  warningMessage?: string | null;
}

export async function getNavUser(): Promise<NavUserWithWarning | null> {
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
      .select("display_name, warning_message")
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
      warningMessage: profile?.warning_message ?? null,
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
      <WarningBanner initialWarning={user?.warningMessage ?? null} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <Footer />
      <MobileNav isAuthenticated={Boolean(user)} />
    </div>
  );
}
