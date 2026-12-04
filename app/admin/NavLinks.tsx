"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 sm:mx-0 sm:w-full sm:px-0">
      <ul className="flex gap-1 whitespace-nowrap">
        {tabs.map((t) => {
          const on = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined}
                className={`flex min-h-11 items-center px-3 text-sm font-semibold no-underline ${on ? "bg-red text-paper" : "text-paper hover:bg-navy-2"}`}>{t.label}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
