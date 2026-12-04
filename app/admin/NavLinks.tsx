"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Admin tabs: one row that scrolls sideways on phones, with the open tab kept in view. */
export function NavLinks({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  const current = useRef<HTMLAnchorElement>(null);
  useEffect(() => { current.current?.scrollIntoView({ block: "nearest", inline: "center" }); }, [path]);
  return (
    <nav aria-label="Admin" className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:w-full sm:px-0">
      <ul className="m-0 flex w-max list-none gap-1 p-0 whitespace-nowrap">
        {tabs.map((t) => {
          const on = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
          return (
            <li key={t.href} className="shrink-0">
              <Link href={t.href} ref={on ? current : undefined} aria-current={on ? "page" : undefined}
                className={`flex min-h-11 items-center px-3 text-sm font-semibold no-underline ${on ? "bg-red text-paper" : "text-paper hover:bg-navy-2"}`}>{t.label}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
