"use client";
import { useEffect, useRef, useState } from "react";
import type { Links } from "@/lib/content";
import { LogoImg } from "./Logo";

/** CAC logo: clicking it offers Website or Instagram. */
export function CacMenu({ links, chip = "CAC", height, up = false, className = "" }: { links: Pick<Links, "cacWebsite" | "cacInstagram">; chip?: string; height?: number; up?: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("click", onDoc);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <span ref={wrap} className={`cacm ${className}`}>
      <button ref={btn} type="button" className="lk cacbtn" aria-haspopup="true" aria-expanded={open} aria-label="CAC: website or Instagram" onClick={() => setOpen((o) => !o)}>
        <LogoImg src="/logos/cac-web.png" alt="CAC" chip={chip} height={height} />
      </button>
      {open && (
        <span className={`cacpop${up ? " up" : ""}`} role="menu">
          <a ref={first} role="menuitem" href={links.cacWebsite} target="_blank" rel="noopener" onClick={() => setOpen(false)}>Website</a>
          <a role="menuitem" href={links.cacInstagram} target="_blank" rel="noopener" onClick={() => setOpen(false)}>Instagram</a>
        </span>
      )}
    </span>
  );
}
