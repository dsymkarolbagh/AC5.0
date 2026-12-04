import "server-only";

/**
 * Google Drive through the Apps Script web app in apps-script/Code.gs (runs as the Drive owner).
 * Optional: without APPS_SCRIPT_URL + APPS_SCRIPT_SECRET the site keeps files in Supabase Storage only.
 */
export const driveEnabled = () => Boolean(process.env.APPS_SCRIPT_URL && process.env.APPS_SCRIPT_SECRET);

export type DriveSub = "00 Logo" | "01 Payment" | "02 Declaration" | "03 Player Proofs";

async function call<T>(action: string, payload: Record<string, unknown>): Promise<T> {
  const res = await fetch(process.env.APPS_SCRIPT_URL!, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret: process.env.APPS_SCRIPT_SECRET, action, ...payload }),
    redirect: "follow",
    cache: "no-store",
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) throw new Error(`Drive ${action} failed: ${json?.error ?? res.status}`);
  return json as T;
}

export const createTeamFolder = (name: string) =>
  call<{ folderId: string; folderUrl: string; subfolders: Record<DriveSub, string> }>("createTeamFolder", {
    parentId: process.env.DRIVE_PARENT_FOLDER_ID, name,
  });

export async function uploadToDrive(folderId: string, sub: DriveSub, filename: string, blob: Blob) {
  const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
  return call<{ fileId: string; url: string }>("uploadFile", { folderId, subfolder: sub, filename, mimeType: blob.type, base64 });
}

export const renameFolder = (folderId: string, name: string) => call<{ ok: true }>("renameFolder", { folderId, name });

/** <TEAM>_<DOCTYPE>_<PlayerName>_<YYYYMMDD>.<ext> */
export function driveName(team: string, doc: string, ext: string, player?: string) {
  const clean = (s: string) => s.normalize("NFKD").replace(/[^\w]+/g, "").toUpperCase() || "X";
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()).replace(/-/g, "");
  return [clean(team), doc, player ? clean(player) : null, d].filter(Boolean).join("_") + "." + ext;
}
