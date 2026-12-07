import { z } from "zod";

export const createConversationSchema = z.object({
  characterId: z.string().uuid("Invalid character ID."),
});

export const chatMessageSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID."),
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(4000, "Message must be 4000 characters or fewer."),
});

export const regenerateSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID."),
  turnId: z.string().uuid("Invalid turn ID."),
});

export const continueSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation ID."),
});

export const editMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty.")
    .max(4000, "Message must be 4000 characters or fewer."),
});

export const adultModeSchema = z.object({
  adultMode: z.boolean(),
});
