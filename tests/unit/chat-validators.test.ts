import { describe, expect, it } from "vitest";
import {
  adultModeSchema,
  chatMessageSchema,
  continueSchema,
  createConversationSchema,
  editMessageSchema,
  regenerateSchema,
} from "@/lib/validators/chat";

describe("Phase 2 chat Zod schemas", () => {
  const validUuid = "11111111-1111-4111-8111-111111111101";

  it("validates createConversationSchema", () => {
    expect(
      createConversationSchema.safeParse({ characterId: validUuid }).success
    ).toBe(true);
    expect(
      createConversationSchema.safeParse({ characterId: "bad-id" }).success
    ).toBe(false);
  });

  it("enforces 1..4000 char bounds on chatMessageSchema", () => {
    expect(
      chatMessageSchema.safeParse({ conversationId: validUuid, content: "   " })
        .success
    ).toBe(false);
    expect(
      chatMessageSchema.safeParse({
        conversationId: validUuid,
        content: "a".repeat(4001),
      }).success
    ).toBe(false);
    expect(
      chatMessageSchema.safeParse({
        conversationId: validUuid,
        content: "Hello!",
      }).success
    ).toBe(true);
  });

  it("validates regenerate, continue, edit, and adultMode schemas", () => {
    expect(
      regenerateSchema.safeParse({
        conversationId: validUuid,
        turnId: validUuid,
      }).success
    ).toBe(true);
    expect(
      continueSchema.safeParse({ conversationId: validUuid }).success
    ).toBe(true);
    expect(editMessageSchema.safeParse({ content: "Updated" }).success).toBe(
      true
    );
    expect(adultModeSchema.safeParse({ adultMode: true }).success).toBe(true);
  });
});
