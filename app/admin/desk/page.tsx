import { Suspense } from "react";
import Link from "next/link";
import { after } from "next/server";
import { requireRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { waLink } from "@/lib/content";
import { LiveRefresh } from "@/components/LiveRefresh";
import { TeamCrest } from "@/components/TeamCrest";
import { BalanceButtons, RefreshmentsButton } from "./DeskButtons";

const hm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const FILTERS = { all: "All", unpaid: "Balance due", refresh: "No refreshments", docs: "Documents incomplete" } as const;

async function DeskContent({ searchParams }: PageProps<"/admin/desk">) {
  await requireRole("super_admin", "form_admin");
  const { show: raw } = await searchParams;
  const show = (typeof raw === "string" && raw in FILTERS ? raw : "all") as keyof typeof FILTERS;
  const admin = supabaseAdmin();
  after(async () => { await admin.rpc("send_auto_notices"); });   // backup for pg_cron
  const { data: ed } = await admin.from("editions").select("id").eq("is_current", true).maybeSingle();
  if (!ed) return <p>No current edition is set.</p>;
  const [{ data: teams }, { data: pays }, { data: matches }, { data: players }, { data: docs }] = await Promise.all([
    admin.from("teams").select("id,name,parish,place_no,logo_url,colour_primary,payment_status,refreshments_at,registrations(rep_name,rep_whatsapp)").eq("edition_id", ed.id).in("status", ["registered", "active"]).order("place_no"),
    admin.from("payments").select("team_id,method").eq("edition_id", ed.id).eq("kind", "balance").eq("status", "verified"),
    admin.from("matches").select("home_team_id,away_team_id,kickoff_at").eq("edition_id", ed.id).order("kickoff_at"),
    admin.from("players").select("id,team_id,status").eq("edition_id", ed.id),
    admin.from("current_documents").select("team_id,kind,status").eq("edition_id", ed.id).eq("kind", "declaration"),
  ]);
  const method = new Map((pays ?? []).map((p) => [p.team_id, p.method as string]));
  const firstKick = new Map<string, string>();
  for (const m of matches ?? []) for (const t of [m.home_team_id, m.away_team_id]) if (t && !firstKick.has(t)) firstKick.set(t, m.kickoff_at);

  const rows = (teams ?? []).map((t) => {
    const squad = (players ?? []).filter((p) => p.team_id === t.id);
    const decl = (docs ?? []).find((d) => d.team_id === t.id);
    const docsOk = squad.length >= 6 && decl?.status === "verified" && squad.every((p) => p.status === "verified");
    const rep = (Array.isArray(t.registrations) ? t.registrations[0] : t.registrations) as { rep_name: string; rep_whatsapp: string } | undefined;
    return { t, rep, paid: t.payment_status === "fully_paid", docsOk, toCheck: squad.filter((p) => p.status !== "verified").length + (decl?.status === "verified" ? 0 : 1), first: firstKick.get(t.id) ?? null };
  }).sort((a, b) => (a.first ?? "z").localeCompare(b.first ?? "z"));
  const shown = rows.filter((r) => show === "all" || (show === "unpaid" && !r.paid) || (show === "refresh" && !r.t.refreshments_at) || (show === "docs" && !r.docsOk));
  const count = (f: (r: (typeof rows)[number]) => boolean) => rows.filter(f).length;

  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Match-day desk</h1>
      <p className="m-0 mb-4 text-muted">Teams in order of their first kick-off. Unpaid teams are flagged in Match Control.</p>
      <dl className="mb-4 grid grid-cols-3 gap-2 text-center">
        {([["Balance paid", count((r) => r.paid)], ["Refreshments", count((r) => !!r.t.refreshments_at)], ["Documents done", count((r) => r.docsOk)]] as const).map(([k, v]) => (
          <div key={k} className="border-2 border-navy bg-paper-2 p-2"><dt className="text-xs font-semibold text-muted">{k}</dt><dd className="m-0 font-display text-3xl font-black text-navy">{v}/{rows.length}</dd></div>
        ))}
      </dl>
      <nav aria-label="Filter teams" className="mb-4 flex flex-wrap gap-2">
        {Object.entries(FILTERS).map(([k, label]) => (
          <Link key={k} href={k === "all" ? "?" : `?show=${k}`} aria-current={show === k ? "page" : undefined}
            className={`inline-flex min-h-11 items-center border-2 border-navy px-3 text-sm font-semibold no-underline ${show === k ? "bg-navy text-paper" : "bg-paper text-navy"}`}>{label}</Link>
        ))}
      </nav>
      {rows.length === 0 && <p className="text-muted">No teams yet.</p>}
      {rows.length > 0 && shown.length === 0 && <p className="text-muted">Nothing left here. Every team is done.</p>}
      <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {shown.map(({ t, rep, paid, docsOk, toCheck, first }) => (
          <li key={t.id} className={`border-2 bg-paper-2 p-3 ${paid ? "border-navy" : "border-red"}`}>
            <div className="mb-3 flex items-center gap-3">
              <TeamCrest team={{ name: t.name, logo: t.logo_url ?? undefined, colours: [t.colour_primary, "#F2E8D2"] }} size={40} />
              <div className="min-w-0 flex-1">
                <b className="block truncate text-navy">{t.name}</b>
                <span className="text-xs text-muted">#{t.place_no} · {first ? `first match ${hm(first)}` : "no fixtures yet"}</span>
              </div>
              {rep?.rep_whatsapp && <a href={waLink(`Hi ${rep.rep_name.split(" ")[0]}, `, rep.rep_whatsapp)} target="_blank" rel="noopener" aria-label={`WhatsApp ${rep.rep_name}`} className="inline-flex min-h-11 items-center bg-[#1E6B4E] px-3 text-xs font-bold text-paper no-underline">WhatsApp</a>}
            </div>
            <div className="grid gap-3">
              <div><span className="mb-1 block text-xs font-bold tracking-wider text-muted uppercase">Balance ₹2,500</span>
                <BalanceButtons team={t.id} name={t.name} paid={paid} method={method.get(t.id) ?? null} canPay={["advance_verified", "balance_pending"].includes(t.payment_status)} /></div>
              <div><span className="mb-1 block text-xs font-bold tracking-wider text-muted uppercase">Refreshments</span>
                <RefreshmentsButton team={t.id} at={t.refreshments_at ? hm(t.refreshments_at) : null} /></div>
              <div className="text-sm">
                <span className="mr-2 text-xs font-bold tracking-wider text-muted uppercase">Documents</span>
                {docsOk ? <b className="text-[#1E6B4E]">✓ Complete</b> : <Link href="/admin/documents?show=all" className="font-semibold text-red">{toCheck} still to sort out</Link>}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <LiveRefresh tables={["teams"]} />
    </>
  );
}

export default function DeskPage(props: PageProps<"/admin/desk">) {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><DeskContent {...props} /></Suspense>;
}
