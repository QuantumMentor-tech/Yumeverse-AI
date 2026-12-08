import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/api/error";
import { getScenePresetById } from "@/lib/llm/scenePresets";
import { checkInputWithClassifier } from "@/lib/safety/checkInput";

const scenePatchSchema = z.object({
  presetId: z.string().optional(),
  customScene: z
    .string()
    .trim()
    .max(300, "Custom scene must be 300 characters or fewer.")
    .optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Please log in to continue.");
  }

  const { data: conversation } = await supabase
    .from("conversations")
    .select("id, user_id")
    .eq("id", params.id)
    .maybeSingle();

  if (!conversation || conversation.user_id !== user.id) {
    return apiError(404, "NOT_FOUND", "Conversation not found.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Invalid request body.");
  }

  const parsed = scenePatchSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Invalid scene request."
    );
  }

  let scenarioOverride: string | null = null;
  let sceneLabel = "Default";

  if (parsed.data.customScene && parsed.data.customScene.length > 0) {
    const safety = await checkInputWithClassifier(parsed.data.customScene);
    if (!safety.allowed) {
      return apiError(
        422,
        "SAFETY_BLOCKED",
        "That request isn't allowed on Yumeverse."
      );
    }
    scenarioOverride = parsed.data.customScene;
    sceneLabel = "Custom scene";
  } else if (parsed.data.presetId) {
    const preset = getScenePresetById(parsed.data.presetId);
    if (!preset) {
      return apiError(400, "INVALID_PRESET", "Unknown scene preset.");
    }
    scenarioOverride = preset.instruction;
    sceneLabel = preset.label;
  }

  const { error: updateError } = await supabase
    .from("conversations")
    .update({ scenario_override: scenarioOverride })
    .eq("id", params.id)
    .eq("user_id", user.id);

  if (updateError) {
    return apiError(500, "DB_ERROR", "Failed to update scene.");
  }

  const eventLabel = scenarioOverride
    ? `Scene changed to: ${sceneLabel}`
    : "Scene reset to Default";

  const { data: eventRow } = await supabase
    .from("conversation_events")
    .insert({
      conversation_id: params.id,
      event_type: "scene_change",
      label: eventLabel,
    })
    .select("id, event_type, label, created_at")
    .single();

  return NextResponse.json({
    scenarioOverride,
    sceneLabel,
    event: eventRow ?? null,
  });
}
