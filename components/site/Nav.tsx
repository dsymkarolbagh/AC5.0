"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Links } from "@/lib/content";
import { LogoLink } from "@/components/Logo";

export const TABS = [
  { href: "/", label: "Home", icon: "M3 11 12 3l9 8v10h-6v-6H9v6H3z" },
  { href: "/live", label: "Live", icon: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM2 12a10 10 0 0 1 3-7l1.5 1.5A8 8 0 0 0 4 12a8 8 0 0 0 2.5 5.5L5 19a10 10 0 0 1-3-7zm20 0a10 10 0 0 1-3 7l-1.5-1.5A8 8 0 0 0 20 12a8 8 0 0 0-2.5-5.5L19 5a10 10 0 0 1 3 7z" },
  { href: "/fixtures", label: "Fixtures", icon: "M4 4h16v4H4zm0 6h16v4H4zm0 6h16v4H4z" },
  { href: "/tables", label: "Tables", icon: "M3 4h18v16H3zm2 2v3h14V6zm0 5v3h6v-3zm8 0v3h6v-3zm-8 5v2h6v-2zm8 0v2h6v-2z" },
  { href: "/updates", label: "Updates", icon: "M4 4h16v12H7l-3 3zm3 4v2h10V8zm0 4v2h7v-2z" },
] as const;

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** Desktop top navbar (AC crest + DSYM logo). Hidden on small screens, where the bottom tab bar is used. */
export function TopNav({ links }: { links: Links }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b-4 border-gold bg-navy">
      <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-2 sm:px-[3vw]">
        <LogoLink href={links.acInstagram} src="/logos/ac-web.png" alt="Augustine Championship 5.0 on Instagram" chip="AC 5.0" height={44} />
        <LogoLink href={links.dsymInstagram} src="/logos/dsym-web.png" alt="DSYM Karol Bagh on Instagram" chip="DSYM" height={44} />
        <nav aria-label="Main" className="ml-auto hidden md:block">
          <ul className="flex gap-1">
            {[...TABS, { href: "/editions", label: "Editions" }].map((t) => (
              <li key={t.href}>
                <Link href={t.href} aria-current={isActive(path, t.href) ? "page" : undefined}
                  className={`flex min-h-11 items-center px-3 font-semibold no-underline ${isActive(path, t.href) ? "bg-red text-paper" : "text-paper hover:bg-navy-2"}`}>
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <Link href="/register" className="ml-auto inline-flex min-h-11 items-center bg-red px-4 font-bold text-paper no-underline shadow-[3px_3px_0_var(--gold)] md:ml-2">Register</Link>
      </div>
    </header>
  );
}

/** Mobile bottom tab bar. On the home page it waits until the story intro is scrolled past. */
export function BottomTabs() {
  const path = usePathname();
  const [storyShown, setStoryShown] = useState(true);
  const hidden = path === "/" && storyShown;
  useEffect(() => {
    const story = document.getElementById("story");
    if (!story) return;
    const io = new IntersectionObserver(([e]) => setStoryShown(e.intersectionRatio > 0.35), { threshold: [0, 0.35, 1] });
    io.observe(story);
    return () => io.disconnect();
  }, [path]);
  if (["/admin", "/team", "/login", "/account"].some((p) => path.startsWith(p))) return null;
  return (
    <nav aria-label="Tabs" className={`fixed inset-x-0 bottom-0 z-40 border-t-4 border-gold bg-navy pb-[env(safe-area-inset-bottom)] transition-transform md:hidden ${hidden ? "translate-y-full" : ""}`} aria-hidden={hidden || undefined} inert={hidden || undefined}>
      <ul className="grid grid-cols-5">
        {TABS.map((t) => {
          const on = isActive(path, t.href);
          return (
            <li key={t.href}>
              <Link href={t.href} aria-current={on ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold no-underline ${on ? "text-gold" : "text-paper"}`}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor"><path d={t.icon} /></svg>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
