import { Link } from "@tanstack/react-router";
import { Home, List, MessageSquare, User } from "lucide-react";

const tabs = [
  { label: "Home", icon: Home, active: true },
  { label: "My Plans", icon: List, active: false },
  { label: "Chats", icon: MessageSquare, active: false },
  { label: "Profile", icon: User, active: false },
] as const;

export function BottomNav() {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 bg-primary pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map(({ label, icon: Icon, active }) => (
          <li key={label}>
            {active ? (
              <Link
                to="/"
                aria-current="page"
                className="flex min-h-16 flex-col items-center justify-center gap-1 text-highlight"
              >
                <Icon className="size-6" aria-hidden="true" />
                <span className="text-base font-semibold">{label}</span>
                <span className="h-1 w-8 rounded-full bg-highlight" aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                className="flex min-h-16 w-full flex-col items-center justify-center gap-1 text-primary-foreground"
              >
                <Icon className="size-6" aria-hidden="true" />
                <span className="text-base">{label}</span>
                <span className="h-1 w-8" aria-hidden="true" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
