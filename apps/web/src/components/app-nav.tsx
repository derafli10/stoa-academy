"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { id } from "@/messages/id";
import { Icon } from "./icons";
import { LinkHint } from "./link-hint";

const { account, nav } = id;
const review = "/belajar/ulang";
const places = [
  {
    href: "/belajar",
    label: nav.learn,
    icon: "book",
    isHere: (path: string) => path.startsWith("/belajar") && path !== review,
  },
  { href: review, label: nav.review, icon: "repeat", isHere: (path: string) => path === review },
  { href: "/akun", label: account.heading, icon: "user", isHere: (path: string) => path === "/akun" },
] as const;

/** At the top of a wide screen, at the bottom of a phone. */
export function AppNav({ dueReviews }: Readonly<{ dueReviews: ReactNode }>) {
  const path = usePathname();
  return (
    <nav
      aria-label={nav.label}
      className="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-10 max-sm:border-t max-sm:border-line max-sm:bg-white max-sm:pb-[env(safe-area-inset-bottom)] [@media(max-height:500px)]:static"
    >
      <ul className="flex sm:gap-2">
        {places.map(({ href, label, icon, isHere }) => (
          <li key={href} className="max-sm:grow max-sm:basis-0">
            <Link
              href={href}
              aria-current={isHere(path) ? "page" : undefined}
              className="relative flex items-center justify-center rounded-lg font-medium text-muted hover:text-brand focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-brand aria-[current]:font-semibold aria-[current]:text-brand max-sm:min-h-16 max-sm:flex-col max-sm:gap-0.5 max-sm:text-sm sm:min-h-11 sm:gap-2 sm:px-3.5 sm:hover:bg-sage sm:aria-[current]:bg-sage"
            >
              <Icon name={icon} />
              <span className="flex items-center gap-1.5">
                {label}
                {href === review ? dueReviews : null}
              </span>
              <LinkHint />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
