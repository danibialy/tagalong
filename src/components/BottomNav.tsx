import { Link } from "@tanstack/react-router";
import { Home, List, MessageSquare, User } from "lucide-react";

type Tab = "Home" | "My Plans" | "Chats" | "Profile";

const tabs = [
  { label: "Home", icon: Home, to: "/" },
  { label: "My Plans", icon: List, to: "/my-plans" },
  { label: "Chats", icon: MessageSquare, to: "/chats" },
  { label: "Profile", icon: User, to: "/profile" },
] as const;

export function BottomNav({ active }: { active: Tab }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 bg-primary pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map(({ label, icon: Icon, to }) => {
          const isActive = label === active;
          const cls = `flex min-h-16 w-full flex-col items-center justify-center gap-1 ${
            isActive ? "text-highlight" : "text-primary-foreground"
          }`;
          const inner = (
            <>
              <Icon className="size-6" aria-hidden="true" />
              <span className={`text-base ${isActive ? "font-semibold" : ""}`}>{label}</span>
              <span className={`h-1 w-8 rounded-full ${isActive ? "bg-highlight" : ""}`} aria-hidden="true" />
            </>
          );
          return (
            <li key={label}>
              {to ? (
                <Link to={to} aria-current={isActive ? "page" : undefined} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" className={cls}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
