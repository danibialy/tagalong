export function formatMessageTime(value: string): string {
  return new Date(value).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function formatChatListTime(value: string, now = new Date()): string {
  const date = new Date(value);
  const sameDay = date.toLocaleDateString("en-CA") === now.toLocaleDateString("en-CA");
  if (sameDay) return formatMessageTime(value);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
