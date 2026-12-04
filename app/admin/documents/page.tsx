import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { Review } from "./Review";

type Doc = { id: string; team_id: string; kind: string; player_id: string | null; status: string; reject_reason: string | null; file_path: string | null; drive_url: string | null; created_at: string };
type Player = { id: string; team_id: string; full_name: string; jersey_no: number; position: string; is_guest: boolean; status: string; reject_reason: string | null };

const STATUS: Record<string, [string, string]> = {
  missing: ["Missing", "border-2 border-dashed border-muted text-muted"],
  pending: ["To check", "bg-gold text-navy"],
  verified: ["Verified", "bg-[#1E6B4E] text-paper"],
  rejected: ["Rejected", "bg-red text-paper"],
};
const Badge = ({ s }: { s: string }) => <span className={`px-2 py-0.5 text-xs font-bold whitespace-nowrap ${STATUS[s]?.[1] ?? ""}`}>{STATUS[s]?.[0] ?? s}</span>;

async function DocumentsContent({ searchParams }: PageProps<"/admin/documents">) {
  await requireRole("super_admin", "form_admin");
  const { show } = await searchParams;
  const onlyTodo = show !== "all";
  const admin = supabaseAdmin();
  const { data: ed } = await admin.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return <p>No current edition is set.</p>;
  const [{ data: teams }, { data: players }, { data: docs }, { data: decls }] = await Promise.all([
    admin.from("teams").select("id,name,parish,place_no,logo_url").eq("edition_id", ed.id).in("status", ["registered", "active"]).order("place_no"),
    admin.from("players").select("id,team_id,full_name,jersey_no,position,is_guest,status,reject_reason").eq("edition_id", ed.id).order("jersey_no"),
    admin.from("current_documents").select("id,team_id,kind,player_id,status,reject_reason,file_path,drive_url,created_at").eq("edition_id", ed.id).in("kind", ["player_proof", "declaration"]),
    admin.from("parish_declarations").select("team_id,document_id,priest_name,priest_phone,players,signed_at").eq("edition_id", ed.id).order("signed_at", { ascending: false }),
  ]);
  type Decl = { team_id: string; document_id: string; priest_name: string; priest_phone: string; players: { id: string; name: string; guest: boolean }[]; signed_at: string };
  const signedFor = new Map<string, Decl>();
  for (const d of (decls ?? []) as Decl[]) if (!signedFor.has(d.team_id)) signedFor.set(d.team_id, d);
  const allDocs = (docs ?? []) as Doc[];
  const proofOf = new Map(allDocs.filter((d) => d.kind === "player_proof").map((d) => [d.player_id!, d]));
  const declOf = new Map(allDocs.filter((d) => d.kind === "declaration").map((d) => [d.team_id, d]));
  const squads = new Map<string, Player[]>();
  for (const p of (players ?? []) as Player[]) squads.set(p.team_id, [...(squads.get(p.team_id) ?? []), p]);

  const paths = allDocs.map((d) => d.file_path).filter(Boolean) as string[];
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data } = await admin.storage.from("team-files").createSignedUrls(paths, 3600);
    for (const x of data ?? []) if (x.path && x.signedUrl) signed.set(x.path, x.signedUrl);
  }
  const link = (d?: Doc) => (d ? (d.file_path && signed.get(d.file_path)) || d.drive_url : null);

  const toCheck = allDocs.filter((d) => d.status === "pending").length;
  const rows = (teams ?? []).map((t) => {
    const squad = squads.get(t.id) ?? [];
    const decl = declOf.get(t.id);
    const short = Math.max(0, 6 - squad.length), noProof = squad.filter((p) => !proofOf.has(p.id)).length;
    const missing = [
      short && `${short} player${short === 1 ? "" : "s"}`,
      noProof && `${noProof} ID proof${noProof === 1 ? "" : "s"}`,
      !decl && "declaration",
    ].filter(Boolean).join(" · ");
    const pending = squad.filter((p) => proofOf.get(p.id)?.status === "pending").length + (decl?.status === "pending" ? 1 : 0);
    const done = squad.length >= 6 && !!decl && decl.status === "verified" && squad.every((p) => p.status === "verified");
    return { t, squad, decl, missing, pending, done };
  });
  const shown = onlyTodo ? rows.filter((r) => r.pending > 0) : rows;

  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Documents & players</h1>
      <p className="m-0 mb-4 max-w-[70ch] text-muted">{toCheck} document{toCheck === 1 ? "" : "s"} to check. Verifying a proof also verifies the player; a rejection reason is shown to the team manager, who can upload again.</p>

      {/* overview */}
      <div className="mb-6 overflow-x-auto border-2 border-navy bg-paper-2 shadow-print">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-navy text-paper"><tr>{["#", "Team", "Players", "Proofs verified", "Declaration", "Still missing", "To check"].map((h) => <th key={h} scope="col" className="px-3 py-2 whitespace-nowrap">{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-4 text-muted">No teams yet.</td></tr>}
            {rows.map(({ t, squad, decl, missing, pending, done }) => (
              <tr key={t.id} className="border-t border-[#D9CDB2]">
                <td className="px-3 py-2 font-bold">{t.place_no}</td>
                <td className="px-3 py-2 font-semibold"><a href={`#t-${t.id}`}>{t.name}</a>{done && <span className="ml-2 text-xs text-[#1E6B4E]">✓ complete</span>}</td>
                <td className="px-3 py-2">{squad.length}/8</td>
                <td className="px-3 py-2">{squad.filter((p) => p.status === "verified").length}/{squad.length}</td>
                <td className="px-3 py-2"><Badge s={decl?.status ?? "missing"} /></td>
                <td className={`px-3 py-2 whitespace-nowrap ${missing ? "font-bold text-red" : "text-muted"}`}>{missing || "—"}</td>
                <td className="px-3 py-2">{pending ? <b>{pending}</b> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <nav aria-label="Filter" className="mb-4 flex gap-2 text-sm">
        <a href="?show=todo" aria-current={onlyTodo ? "page" : undefined} className={`min-h-11 border-2 border-navy px-3 py-2 font-semibold no-underline ${onlyTodo ? "bg-navy text-paper" : "text-navy"}`}>Teams with something to check</a>
        <a href="?show=all" aria-current={!onlyTodo ? "page" : undefined} className={`min-h-11 border-2 border-navy px-3 py-2 font-semibold no-underline ${!onlyTodo ? "bg-navy text-paper" : "text-navy"}`}>All teams</a>
      </nav>
      {shown.length === 0 && <p className="text-muted">Nothing waiting to be checked.</p>}

      <div className="grid gap-6">
        {shown.map(({ t, squad, decl }) => (
          <section key={t.id} id={`t-${t.id}`} aria-labelledby={`h-${t.id}`} className="scroll-mt-4 border-2 border-navy bg-paper-2 p-4 shadow-print">
            <h2 id={`h-${t.id}`} className="m-0 mb-3 flex items-center gap-3 font-display text-2xl font-black">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {t.logo_url && <img src={t.logo_url} alt="" width={40} height={40} className="size-10 border-2 border-navy object-cover" />}
              {t.place_no}. {t.name} <span className="font-sans text-base font-normal text-muted">· {t.parish}</span>
            </h2>
            <ul className="m-0 grid list-none gap-2 p-0">
              <li className="grid items-center gap-3 border-2 border-[#D9CDB2] bg-paper p-3 md:grid-cols-[minmax(0,1fr)_auto_260px]">
                <span>
                  <span className="font-semibold">Parish declaration</span>
                  {(() => {
                    const s = signedFor.get(t.id);
                    if (!s || s.document_id !== decl?.id) return decl ? <span className="block text-xs text-muted">Uploaded file</span> : null;
                    const now = new Set(squad.map((p) => `${p.id}|${p.full_name}|${p.is_guest}`));
                    const changed = s.players.length !== squad.length || s.players.some((p) => !now.has(`${p.id}|${p.name}|${p.guest}`));
                    return (
                      <span className="block text-xs">
                        Signed online by <b>{s.priest_name}</b> · <a href={`tel:${s.priest_phone}`}>{s.priest_phone}</a> · for {s.players.length} players
                        {changed && <b className="ml-1 text-red">· squad changed since signing</b>}
                      </span>
                    );
                  })()}
                </span>
                <span className="flex items-center gap-2"><Badge s={decl?.status ?? "missing"} />{link(decl) && <a href={link(decl)!} target="_blank" rel="noopener" className="text-sm">Open ↗</a>}</span>
                <span>{decl?.status === "pending" ? <Review doc={decl.id} /> : decl?.reject_reason ? <span className="text-xs text-red">{decl.reject_reason}</span> : null}</span>
              </li>
              {squad.map((p) => {
                const d = proofOf.get(p.id);
                return (
                  <li key={p.id} className="grid items-center gap-3 border-2 border-[#D9CDB2] bg-paper p-3 md:grid-cols-[minmax(0,1fr)_auto_260px]">
                    <span><b className="mr-2 font-display text-xl text-red">{p.jersey_no}</b><span className="font-semibold">{p.full_name}</span> <span className="text-xs text-muted">{p.position}{p.is_guest ? " · guest" : ""}</span></span>
                    <span className="flex items-center gap-2"><Badge s={d ? d.status : "missing"} />{link(d) && <a href={link(d)!} target="_blank" rel="noopener" className="text-sm">Open proof ↗</a>}</span>
                    <span>{d?.status === "pending" ? <Review doc={d.id} /> : d?.reject_reason ? <span className="text-xs text-red">{d.reject_reason}</span> : null}</span>
                  </li>
                );
              })}
              {squad.length === 0 && <li className="text-sm text-muted">No players added yet.</li>}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

export default function DocumentsPage(props: PageProps<"/admin/documents">) {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><DocumentsContent {...props} /></Suspense>;
}
