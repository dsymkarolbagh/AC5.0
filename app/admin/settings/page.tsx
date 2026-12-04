import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SettingsForm } from "./SettingsForm";

/** ISO → "YYYY-MM-DDTHH:mm" in IST for <input type="datetime-local"> */
const toLocal = (iso: unknown) =>
  typeof iso === "string" && iso ? new Date(iso).toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0, 16).replace(" ", "T") : "";

async function SettingsPageContent() {
  await requireRole("super_admin");
  const sb = await supabaseServer();
  const { data } = await sb.from("settings").select("key,value");
  const v = Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) as Record<string, unknown>;
  const links = (v.links ?? {}) as Record<string, string>;
  const contact = (v.contact ?? {}) as Record<string, string>;
  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Settings</h1>
      <p className="m-0 mb-6 text-muted">Changes show on the public site within a minute. Times are India time (IST).</p>
      <SettingsForm initial={{
        registration_open: v.registration_open !== false,
        team_cap: String(v.team_cap ?? 16),
        roster_lock_at: toLocal(v.roster_lock_at),
        calendar_end_at: toLocal(v.calendar_end_at),
        twitch_channel: String(v.twitch_channel ?? ""),
        gallery_url: String(v.gallery_url ?? ""),
        upi_id: String(v.upi_id ?? ""),
        upi_qr_url: String(v.upi_qr_url ?? ""),
        acInstagram: links.acInstagram ?? "", dsymInstagram: links.dsymInstagram ?? "", cacWebsite: links.cacWebsite ?? "", cacInstagram: links.cacInstagram ?? "",
        contact_name: contact.name ?? "", contact_phone: contact.phone ?? "",
      }} />
    </>
  );
}

export default function SettingsPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><SettingsPageContent /></Suspense>;
}
