import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/features/header";
import { getNavUser } from "@/components/features/app-shell";
import {
  ChatSidebar,
  type ConversationListItem,
} from "@/components/features/chat-sidebar";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ChatIndexPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?returnTo=/chat");
  }

  const [navUser, { data: convRows }] = await Promise.all([
    getNavUser(),
    supabase
      .from("conversations")
      .select("id, character_id, title, updated_at, characters(id, name, avatar_url)")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(30),
  ]);

  const conversations = (convRows ?? []) as unknown as ConversationListItem[];

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header user={navUser} />
      <main id="main-content" className="flex flex-1 h-[calc(100vh-4rem)]">
        <div className="w-full md:w-72 shrink-0">
          <ChatSidebar conversations={conversations} />
        </div>
        <div className="hidden flex-1 flex-col items-center justify-center gap-4 p-8 text-center md:flex">
          <h1 className="font-heading text-2xl font-bold">
            {conversations.length > 0
              ? "Select a conversation"
              : "Pick a character to start"}
          </h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Choose an existing conversation on the left or browse characters to
            begin a new roleplay.
          </p>
          <Button asChild>
            <Link href="/">Browse characters</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
