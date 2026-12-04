"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "../server/actions";

const links = [
  { href: "/", label: "Affaires" },
  { href: "/planning", label: "Planning" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/boite", label: "Boîte" },
  { href: "/flux", label: "Flux" },
  { href: "/reglages", label: "Réglages" },
];

export function TopBar({
  title,
  aside,
  userName,
}: {
  title: ReactNode;
  aside?: ReactNode;
  userName: string;
}) {
  const pathname = usePathname();
  return (
    <header className="border-b border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-7">
        <nav className="flex flex-wrap gap-1 text-sm" aria-label="Navigation">
          {links.map((link) => {
            const on = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={on ? "page" : undefined}
                className={`rounded-full px-3 py-1 ${on ? "bg-navy text-white" : "text-muted hover:bg-canvas"}`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-3 text-sm text-muted">
          <span>{userName}</span>
          <form action={logoutAction}>
            <button className="rounded-full border border-line px-3 py-1 text-ink">Se déconnecter</button>
          </form>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-1 pb-4 md:px-7">
        <div>{title}</div>
        {aside}
      </div>
    </header>
  );
}
