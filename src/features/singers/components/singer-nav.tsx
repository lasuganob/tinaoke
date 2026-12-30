"use client";

import { Home, ListMusic, Search, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export interface SingerNavProps {
  roomCode: string;
}

const DESTINATIONS = [
  { key: "home", label: "Home", Icon: Home },
  { key: "search", label: "Search", Icon: Search },
  { key: "queue", label: "Queue", Icon: ListMusic },
  { key: "my-songs", label: "My Songs", Icon: User },
] as const;

/**
 * Approved four-destination singer navigation (UX04).
 * Host-only Manage entry stays outside this navigation bar.
 */
export function SingerNav({ roomCode }: SingerNavProps) {
  const pathname = usePathname();
  const base = `/room/${encodeURIComponent(roomCode)}`;

  return (
    <nav
      aria-label="Room navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs"
    >
      <ul className="mx-auto grid max-w-2xl grid-cols-4">
        {DESTINATIONS.map(({ key, label, Icon }) => {
          const href = `${base}/${key}`;
          const active = pathname === href;
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 px-2 text-xs font-medium transition-colors",
                  active
                    ? "text-focus-ring"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
