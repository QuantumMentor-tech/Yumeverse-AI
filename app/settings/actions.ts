"use server";

import { createClient } from "@/lib/supabase/server";
import { adultModeSchema } from "@/lib/validators/chat";

export async function updateAdultModeAction(input: {
  adultMode: boolean;
}): Promise<{ success: boolean; adultMode?: boolean; error?: string }> {
  const parsed = adultModeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid setting value." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: "Please log in again." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ adult_mode: parsed.data.adultMode })
    .eq("id", user.id);

  if (error) {
    return { success: false, error: "Failed to save preference." };
  }

  return { success: true, adultMode: parsed.data.adultMode };
}
