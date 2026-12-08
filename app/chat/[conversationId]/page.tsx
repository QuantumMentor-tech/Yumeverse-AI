import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { CharacterDetail } from "@/lib/characters/queries";
import { Header } from "@/components/features/header";
import { getNavUser } from "@/components/features/app-shell";
import type { ConversationListItem } from "@/components/features/chat-sidebar";
import type { ChatMessageItem } from "@/components/features/chat-message";
import type { ConversationEventItem } from "@/components/features/scene-switcher";
import { SCENE_PRESETS } from "@/lib/llm/scenePresets";
import { getContentPolicy } from "@/lib/safety/policy";
import { ChatWorkspace } from "@/components/features/chat-workspace";

export const dynamic = "force-dynamic";

export default async function ChatConversationPage({
  params,
}: {
  params: { conversationId: string };
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?returnTo=/chat/${params.conversationId}`);
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, user_id, character_id, title, scenario_override")
    .eq("id", params.conversationId)
    .maybeSingle();

  if (!conversation || conversation.user_id !== user.id) {
    notFound();
  }

  const [
    navUser,
    policy,
    { data: character },
    { data: convRows },
    { data: rawMessages },
    { data: rawEvents },
  ] = await Promise.all([
    getNavUser(),
    getContentPolicy(user.id),
    supabase
      .from("characters")
      .select(
        "id, creator_id, name, tagline, avatar_url, personality, backstory, speaking_style, greeting, scenario, age, genres, visibility, content_rating, moderation_status, deleted_at, chat_count, created_at"
      )
      .eq("id", conversation.character_id)
      .maybeSingle(),
    supabase
      .from("conversations")
      .select(
        "id, character_id, title, updated_at, characters(id, name, avatar_url)"
      )
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(30),
    supabase
      .from("messages")
      .select("id, role, content, turn_id, is_selected, metadata, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("conversation_events")
      .select("id, event_type, label, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true }),
  ]);

  const characterDeleted =
    !character ||
    Boolean(character.deleted_at) ||
    character.moderation_status !== "visible";
  const matureLocked =
    Boolean(character) &&
    character!.content_rating === "mature" &&
    !policy.canViewMature;
  const resolvedCharacter: CharacterDetail = character
    ? (character as CharacterDetail)
    : {
        id: conversation.character_id,
        creator_id: null,
        name: "Character removed",
        tagline: null,
        avatar_url: null,
        personality: null,
        backstory: null,
        speaking_style: null,
        greeting: null,
        scenario: null,
        age: 18,
        genres: [],
        visibility: "private",
        content_rating: "general",
        chat_count: 0,
        created_at: new Date().toISOString(),
      };

  const matchedPreset = conversation.scenario_override
    ? SCENE_PRESETS.find((p) => p.instruction === conversation.scenario_override)
    : undefined;
  const initialSceneLabel = conversation.scenario_override
    ? (matchedPreset?.label ?? "Custom scene")
    : null;

  const variantsByTurn = new Map<
    string,
    { id: string; content: string; is_selected: boolean; created_at: string }[]
  >();
  for (const m of rawMessages ?? []) {
    const list = variantsByTurn.get(m.turn_id) ?? [];
    list.push({
      id: m.id,
      content: m.content,
      is_selected: m.is_selected,
      created_at: m.created_at,
    });
    variantsByTurn.set(m.turn_id, list);
  }

  const initialMessages: ChatMessageItem[] = (rawMessages ?? [])
    .filter((m) => m.is_selected)
    .map((m) => {
      const variants = variantsByTurn.get(m.turn_id) ?? [];
      const variantIndex = Math.max(
        0,
        variants.findIndex((v) => v.id === m.id)
      );
      return {
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        turn_id: m.turn_id,
        created_at: m.created_at,
        variantCount: Math.max(1, variants.length),
        variantIndex,
        variants,
        metadata: (m.metadata ?? null) as { memoryIds?: string[] } | null,
      };
    });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header user={navUser} />
      <main id="main-content" className="flex-1">
        <ChatWorkspace
          conversationId={conversation.id}
          character={resolvedCharacter}
          characterDeleted={characterDeleted}
          matureLocked={matureLocked}
          initialSceneLabel={initialSceneLabel}
          initialEvents={(rawEvents ?? []) as ConversationEventItem[]}
          initialConversations={
            (convRows ?? []) as unknown as ConversationListItem[]
          }
          initialMessages={initialMessages}
        />
      </main>
    </div>
  );
}
