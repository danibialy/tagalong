export function canAccessChat(isOrganizer: boolean, requestStatus: string | null): boolean {
  return isOrganizer || requestStatus === "accepted";
}

export function canSendChatMessage(body: string): boolean {
  return body.trim().length > 0;
}

export function compareChatActivity(a: string, b: string): number {
  return Date.parse(b) - Date.parse(a);
}
