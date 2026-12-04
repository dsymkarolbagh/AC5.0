"use server";
import { after } from "next/server";
import { refresh, updateTag } from "next/cache";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { SITE_TAG } from "@/lib/data";
import { driveEnabled, driveName, uploadToDrive, type DriveSub } from "@/lib/drive";

export type TeamState = { error?: string; ok?: string } | undefined;

const POS = ["GK", "DEF", "MID", "FWD"] as const;
const MB = 1024 * 1024;

/** Database messages from triggers are already written for people; anything else gets a plain fallback. */
function friendly(msg: string) {
  if (msg.includes("players_team_id_jersey_no_key")) return "Another player already wears that number.";
  if (/squad|guest|locked|Form Admin|Lineups|starters|goalkeeper|substitute|squad/.test(msg)) return msg;
  console.error(msg);
  return "Something went wrong. Please try again.";
}

/** Team Manager: add or edit a player (name, number, position, from another parish). */
export async function savePlayer(_: TeamState, fd: FormData): Promise<TeamState> {
  const me = await requireRole("team_manager");
  const id = String(fd.get("id") ?? "");
  const full_name = String(fd.get("full_name") ?? "").trim().replace(/\s+/g, " ");
  const jersey_no = Number(fd.get("jersey_no"));
  const position = String(fd.get("position") ?? "") as (typeof POS)[number];
  const is_guest = fd.get("is_guest") === "on";
  if (full_name.length < 3 || full_name.length > 60) return { error: "Enter the player’s full name." };
  if (!Number.isInteger(jersey_no) || jersey_no < 1 || jersey_no > 99) return { error: "Jersey number must be 1–99." };
  if (!POS.includes(position)) return { error: "Pick a position." };

  const sb = await supabaseServer();
  const row = { full_name, jersey_no, position, is_guest };
  const { error } = id
    ? await sb.from("players").update(row).eq("id", id).eq("team_id", me.teamId!)
    : await sb.from("players").insert({ ...row, team_id: me.teamId!, edition_id: (await editionOf(me.teamId!)) });
  if (error) return { error: friendly(error.message) };
  updateTag(SITE_TAG);
  refresh();
  return { ok: id ? "Player updated." : `${full_name} added.` };
}

export async function deletePlayer(_: TeamState, fd: FormData): Promise<TeamState> {
  const me = await requireRole("team_manager");
  const sb = await supabaseServer();
  const { error } = await sb.from("players").delete().eq("id", String(fd.get("id") ?? "")).eq("team_id", me.teamId!);
  if (error) return { error: friendly(error.message) };
  updateTag(SITE_TAG);
  refresh();
  return { ok: "Player removed." };
}

async function editionOf(teamId: string) {
  const { data } = await supabaseAdmin().from("teams").select("edition_id").eq("id", teamId).single();
  return data!.edition_id as string;
}

/** Team Manager: upload a player's Christian proof or the parish declaration letter (image or PDF, ≤ 5 MB). */
export async function uploadDocument(_: TeamState, fd: FormData): Promise<TeamState> {
  const me = await requireRole("team_manager");
  const kind = String(fd.get("kind") ?? "");
  const playerId = String(fd.get("player") ?? "") || null;
  const file = fd.get("file");
  if (kind !== "player_proof" && kind !== "declaration") return { error: "Unknown document." };
  if (kind === "player_proof" && !playerId) return { error: "Pick the player." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  if (file.size > 5 * MB) return { error: "The file must be under 5 MB." };
  if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type)) return { error: "Upload a photo (JPG, PNG) or a PDF." };

  const admin = supabaseAdmin();
  const { data: team } = await admin.from("teams").select("id,name,edition_id,status").eq("id", me.teamId!).single();
  if (!team || !["registered", "active"].includes(team.status)) return { error: "Your team is not active." };
  let playerName: string | undefined;
  if (playerId) {
    const { data: p } = await admin.from("players").select("full_name").eq("id", playerId).eq("team_id", team.id).maybeSingle();
    if (!p) return { error: "That player is not in your squad." };
    playerName = p.full_name;
  }

  const ext = file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${team.id}/${kind}/${playerId ?? "team"}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const up = await admin.storage.from("team-files").upload(path, file, { contentType: file.type });
  if (up.error) { console.error(up.error); return { error: "Could not save the file. Please try again." }; }

  const name = driveName(team.name, kind === "declaration" ? "DECLARATION" : "PROOF", ext, playerName);
  const sb = await supabaseServer();
  const { data: doc, error } = await sb.from("documents")
    .insert({ edition_id: team.edition_id, team_id: team.id, player_id: playerId, kind, file_path: path, file_name: name, uploaded_by: me.id, status: "pending" })
    .select("id").single();
  if (error) { await admin.storage.from("team-files").remove([path]); return { error: friendly(error.message) }; }

  if (driveEnabled()) {
    const sub: DriveSub = kind === "declaration" ? "02 Declaration" : "03 Player Proofs";
    after(async () => {
      try {
        const { data: r } = await admin.from("registrations").select("drive_folder_id").eq("team_id", team.id).maybeSingle();
        if (!r?.drive_folder_id) return;
        const d = await uploadToDrive(r.drive_folder_id, sub, name, file);
        await admin.from("documents").update({ drive_file_id: d.fileId, drive_url: d.url }).eq("id", doc.id);
      } catch (e) { console.error("Drive upload", e); }
    });
  }
  refresh();
  return { ok: kind === "declaration" ? "Declaration uploaded. The organisers will check it." : `Proof for ${playerName} uploaded. The organisers will check it.` };
}

/** Team Manager: Starting 6 (one of them the GK) and up to 2 subs. The database locks it 15 minutes before kick-off. */
export async function submitLineup(_: TeamState, fd: FormData): Promise<TeamState> {
  await requireRole("team_manager");
  const match = String(fd.get("match") ?? "");
  const starters = fd.getAll("starter").map(String);
  const subs = fd.getAll("sub").map(String).filter((s) => !starters.includes(s));
  const gk = String(fd.get("gk") ?? "");
  if (starters.length !== 6) return { error: `Pick exactly 6 starters (you picked ${starters.length}).` };
  if (!gk || !starters.includes(gk)) return { error: "Pick your goalkeeper from the 6 starters." };
  if (subs.length > 2) return { error: "At most 2 substitutes." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("submit_lineup", { p_match: match, p_starters: starters, p_gk: gk, p_subs: subs });
  if (error) return { error: friendly(error.message) };
  refresh();
  return { ok: "Lineup saved. You can change it until the lock." };
}

export async function markRead(fd: FormData) {
  const me = await requireRole("team_manager");
  const sb = await supabaseServer();
  await sb.from("notification_reads").upsert({ notification_id: String(fd.get("id") ?? ""), user_id: me.id }, { ignoreDuplicates: true });
  refresh();
}
