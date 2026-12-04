"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { updateTag } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { SITE_TAG } from "@/lib/data";
import { createTeamFolder, driveEnabled, driveName, uploadToDrive } from "@/lib/drive";
import { countryCode, toE164 } from "@/lib/phone";

export type RegisterResult =
  | { ok: true; kind: "place"; place: number; cap: number }
  | { ok: true; kind: "waitlist"; position: number; paid: boolean }
  | { ok: false; error: string; field?: string };

const MB = 1024 * 1024;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();


const MESSAGES: Record<string, { error: string; field?: string }> = {
  name_taken: { error: "A team with this name has already registered. Add a letter or area, like “Karol Bagh B”.", field: "team" },
  closed: { error: "Registration is closed right now." },
  rate_limited: { error: "Too many registrations from this connection. Please try again in an hour, or WhatsApp the organisers." },
  payment_required: { error: "A place has opened up. Please add the payment screenshot and transaction ID, then submit again.", field: "shot" },
  bad_team: { error: "Enter your team name (2–40 characters).", field: "team" },
  no_edition: { error: "Registration isn't set up yet. Please try again later." },
};

export async function submitRegistration(fd: FormData): Promise<RegisterResult> {
  if (!hasSupabase()) return { ok: false, error: "Registration isn't connected yet. Please WhatsApp the organisers." };
  if (str(fd, "website")) return { ok: false, error: "Something went wrong. Please try again." }; // honeypot: people never see this field

  const team = str(fd, "team"), parish = str(fd, "parish"), rep = str(fd, "rep"), email = str(fd, "em");
  const c1 = str(fd, "c1"), c2 = str(fd, "c2"), utrRaw = str(fd, "utr");
  const cc = str(fd, "cc"), wa = toE164(cc, str(fd, "wa"));
  const logo = fd.get("logo"), shot = fd.get("shot");

  if (team.length < 2 || team.length > 40) return { ok: false, error: "Enter your team name (2–40 characters).", field: "team" };
  if (parish.length < 2 || parish.length > 60) return { ok: false, error: "Enter your parish.", field: "parish" };
  if (!HEX.test(c1) || !HEX.test(c2)) return { ok: false, error: "Pick your two team colours.", field: "c1" };
  if (rep.length < 2 || rep.length > 60) return { ok: false, error: "Enter the representative’s name.", field: "rep" };
  if (!countryCode(cc)) return { ok: false, error: "Enter the country code, e.g. +91.", field: "cc" };
  if (!wa) return { ok: false, error: cc.replace(/\D/g, "") === "91" ? "Indian numbers have 10 digits starting with 6, 7, 8 or 9." : "Enter the mobile number without the country code.", field: "wa" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return { ok: false, error: "Enter a valid email address.", field: "em" };
  if (!(logo instanceof File) || logo.size === 0) return { ok: false, error: "Add your team logo.", field: "logo" };
  if (logo.size > 2 * MB || !/^image\/(webp|png|jpeg)$/.test(logo.type)) return { ok: false, error: "The logo must be an image under 2 MB.", field: "logo" };

  const hasShot = shot instanceof File && shot.size > 0;
  const utr = utrRaw ? utrRaw.replace(/\s/g, "") : "";
  if (utr && !/^[A-Za-z0-9]{10,22}$/.test(utr)) return { ok: false, error: "Enter the transaction ID from the payment screen (10–22 letters or digits).", field: "utr" };
  if (hasShot && (shot.size > 5 * MB || !/^image\/(jpeg|png|webp)$/.test(shot.type))) return { ok: false, error: "The screenshot must be an image under 5 MB.", field: "shot" };
  if (hasShot !== Boolean(utr)) return { ok: false, error: hasShot ? "Enter the UPI transaction ID." : "Upload the payment screenshot.", field: hasShot ? "utr" : "shot" };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(ip + (process.env.SUPABASE_SECRET_KEY ?? "")).digest("hex").slice(0, 32);

  const sb = supabaseAdmin();
  const id = crypto.randomUUID();
  const logoExt = logo.type === "image/png" ? "png" : logo.type === "image/jpeg" ? "jpg" : "webp";
  const logoPath = `${id}.${logoExt}`;
  const shotPath = hasShot ? `${id}/advance.${shot.type === "image/png" ? "png" : shot.type === "image/webp" ? "webp" : "jpg"}` : null;

  // files first, so the database row never points at a missing file
  const up1 = await sb.storage.from("team-logos").upload(logoPath, logo, { contentType: logo.type, upsert: false });
  if (up1.error) { console.error("logo upload", up1.error); return { ok: false, error: "Could not save the logo. Please try again." }; }
  if (shotPath) {
    const up2 = await sb.storage.from("team-files").upload(shotPath, shot as File, { contentType: (shot as File).type, upsert: false });
    if (up2.error) { console.error("screenshot upload", up2.error); await sb.storage.from("team-logos").remove([logoPath]); return { ok: false, error: "Could not save the screenshot. Please try again." }; }
  }
  const logoUrl = sb.storage.from("team-logos").getPublicUrl(logoPath).data.publicUrl;

  const { data, error } = await sb.rpc("register_team", {
    p_id: id, p_team: team, p_parish: parish, p_c1: c1, p_c2: c2, p_logo_url: logoUrl, p_logo_path: logoPath,
    p_rep: rep, p_whatsapp: wa, p_email: email, p_utr: utr || null, p_payment_path: shotPath, p_ip_hash: ipHash,
  });
  if (error || !data) {
    await sb.storage.from("team-logos").remove([logoPath]);
    if (shotPath) await sb.storage.from("team-files").remove([shotPath]);
    const known = Object.keys(MESSAGES).find((k) => error?.message.includes(k));
    if (!known) console.error("register_team", error);
    return { ok: false, ...(known ? MESSAGES[known] : { error: "Something went wrong saving your registration. Please try again." }) };
  }

  updateTag(SITE_TAG);
  const r = data as { kind: "place"; place: number; team_id: string } | { kind: "waitlist"; position: number; paid: boolean };

  if (r.kind === "place" && driveEnabled()) {
    const logoBlob = logo, shotBlob = hasShot ? (shot as File) : null;
    after(() => copyToDrive({ registrationId: id, teamId: r.team_id, team, parish, logo: logoBlob, logoExt, shot: shotBlob }));
  }
  if (r.kind === "place") {
    const { data: s } = await sb.from("settings").select("value").eq("key", "team_cap").maybeSingle();
    return { ok: true, kind: "place", place: r.place, cap: Number(s?.value ?? 16) };
  }
  return { ok: true, kind: "waitlist", position: r.position, paid: r.paid };
}

/** After the response: team folder in Drive with the logo and payment screenshot. Failures are logged, never shown to the team. */
async function copyToDrive(x: { registrationId: string; teamId: string; team: string; parish: string; logo: Blob; logoExt: string; shot: Blob | null }) {
  const sb = supabaseAdmin();
  try {
    const { data: ed } = await sb.from("editions").select("id").eq("is_current", true).single();
    const f = await createTeamFolder(`${x.team} – ${x.parish}`);
    await sb.from("registrations").update({ drive_folder_id: f.folderId, drive_folder_url: f.folderUrl }).eq("id", x.registrationId);
    const l = await uploadToDrive(f.folderId, "00 Logo", driveName(x.team, "LOGO", x.logoExt), x.logo);
    await sb.from("documents").insert({ edition_id: ed!.id, team_id: x.teamId, kind: "logo", drive_file_id: l.fileId, drive_url: l.url, status: "verified" });
    if (x.shot) {
      const p = await uploadToDrive(f.folderId, "01 Payment", driveName(x.team, "ADVANCE", "jpg"), x.shot);
      await sb.from("payments").update({ drive_file_id: p.fileId }).eq("team_id", x.teamId).eq("kind", "advance");
      await sb.from("documents").insert({ edition_id: ed!.id, team_id: x.teamId, kind: "payment_advance", drive_file_id: p.fileId, drive_url: p.url });
    }
  } catch (e) {
    console.error("Drive copy failed for", x.team, e);
  }
}
