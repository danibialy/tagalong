import { describe, expect, it } from "vitest";

import { canAccessChat, canSendChatMessage, compareChatActivity } from "@/lib/chat-rules";

describe("plan chat rules", () => {
  it("allows the organizer and an accepted rider", () => {
    expect(canAccessChat(true, null)).toBe(true);
    expect(canAccessChat(false, "accepted")).toBe(true);
  });

  it("blocks pending, declined and cancelled riders", () => {
    expect(canAccessChat(false, "pending")).toBe(false);
    expect(canAccessChat(false, "declined")).toBe(false);
    expect(canAccessChat(false, "cancelled")).toBe(false);
    expect(canAccessChat(false, null)).toBe(false);
  });

  it("disables sending for an empty or whitespace-only message", () => {
    expect(canSendChatMessage("")).toBe(false);
    expect(canSendChatMessage("   ")).toBe(false);
    expect(canSendChatMessage("See you there")).toBe(true);
  });

  it("puts newer chat activity first", () => {
    expect(compareChatActivity("2026-12-06T10:00:00Z", "2026-12-06T11:00:00Z")).toBeGreaterThan(0);
    expect(compareChatActivity("2026-12-06T12:00:00Z", "2026-12-06T11:00:00Z")).toBeLessThan(0);
  });
});
