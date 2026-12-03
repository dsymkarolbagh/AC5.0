"use client";
import { useState } from "react";
import type { Team } from "@/lib/content";

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";

/** Team crest = the uploaded logo; if it fails, a monogram badge in the team's colours. */
export function TeamCrest({ team, size = 48 }: { team: Team; size?: number }) {
  const [failed, setFailed] = useState(false);
  const [c1, c2] = team.colours ?? ["#E31837", "#F2E8D2"];
  if (team.logo && !failed)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={team.logo} alt="" width={size} height={size} loading="lazy" className="block object-contain" style={{ width: size, height: size }} onError={() => setFailed(true)} />;
  return (
    <span aria-hidden="true" className="grid place-items-center font-display font-black" style={{ width: size, height: size, background: c1, color: c2, fontSize: size * 0.4, boxShadow: `3px 3px 0 ${c2}` }}>
      {initials(team.name)}
    </span>
  );
}
