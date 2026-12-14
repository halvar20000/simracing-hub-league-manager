"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * App-style bottom tab bar on phones (hidden from lg up, where the full nav
 * row fits). Respects the iPhone home-indicator inset (viewport-fit=cover).
 */
type Tab = { href: string; key: "home" | "races" | "cr" | "streams" | "more"; match: (p: string) => boolean; icon: string };
const TABS: Tab[] = [
  { href: "/me", key: "home", match: (p) => p === "/me" || p === "/", icon: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" },
  { href: "/calendar", key: "races", match: (p) => p.startsWith("/calendar") || p.startsWith("/leagues"), icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/cas-rating/ranking", key: "cr", match: (p) => p.startsWith("/cas-rating") || p.startsWith("/rating"), icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/streams", key: "streams", match: (p) => p.startsWith("/streams"), icon: "M4 5h16v11H4zM10 9l4 2.5-4 2.5zM8 20h8" },
  { href: "/more", key: "more", match: (p) => ["/more", "/profile", "/registrations", "/reports", "/app", "/hall-of-fame"].some((x) => p.startsWith(x)), icon: "M4 7h16M4 12h16M4 17h16" },
];

export default function MobileTabBar({ labels }: { labels: Record<Tab["key"], string> }) {
  const pathname = usePathname() ?? "/";
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800 bg-[#0a0a0f]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map((t) => {
          const href = t.href;
          const on = t.match(pathname);
          return (
            <li key={t.href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${on ? "text-[#ff6b35]" : "text-zinc-400"}`}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={t.icon} />
                </svg>
                {labels[t.key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
