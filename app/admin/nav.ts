import type { Role } from "@/lib/auth";

/** Admin tabs and who sees them. Sections still to come show what they will hold. */
export const SECTIONS: { slug: string; label: string; roles: Role[]; phase?: number; blurb: string }[] = [
  { slug: "", label: "Overview", roles: ["super_admin", "score_admin", "form_admin"], blurb: "" },
  { slug: "registrations", label: "Registrations", roles: ["super_admin", "form_admin"], phase: 3, blurb: "Registration order, logos, payment screenshots, verify or reject, issue manager logins, waitlist." },
  { slug: "desk", label: "Match-day desk", roles: ["super_admin", "form_admin"], phase: 6, blurb: "Balance received, refreshments collected and documents complete for each team, one tap each." },
  { slug: "documents", label: "Documents & players", roles: ["super_admin", "form_admin"], phase: 4, blurb: "Which players and documents are still missing or waiting for review." },
  { slug: "draw", label: "Groups & draw", roles: ["super_admin"], phase: 5, blurb: "Manual or animated random draw of verified teams into groups A–D." },
  { slug: "schedule", label: "Schedule", roles: ["super_admin", "score_admin", "form_admin"], phase: 5, blurb: "The 31-match schedule. Only the Super Admin can reorder; everyone else sees it read-only." },
  { slug: "match-control", label: "Match Control", roles: ["super_admin", "score_admin"], phase: 5, blurb: "Start, half-time, end, goals, cards, penalties, confirm result, delay later matches." },
  { slug: "notifications", label: "Notifications", roles: ["super_admin", "form_admin"], phase: 6, blurb: "Public announcements and messages to team managers, with WhatsApp links." },
  { slug: "settings", label: "Settings", roles: ["super_admin"], blurb: "" },
  { slug: "users", label: "Users", roles: ["super_admin"], blurb: "" },
  { slug: "audit", label: "Audit log", roles: ["super_admin"], blurb: "" },
];
