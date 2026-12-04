import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

const fmt = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

async function AuditPageContent() {
  await requireRole("super_admin");
  const sb = await supabaseServer();
  const { data, error } = await sb.from("audit_log").select("id,at,actor,action,entity,entity_id,before,after").order("at", { ascending: false }).limit(200);
  const { data: people } = await sb.from("profiles").select("id,display_name,role");
  const who = new Map((people ?? []).map((p) => [p.id, p.display_name ?? p.role]));
  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Audit log</h1>
      <p className="m-0 mb-6 text-muted">The latest 200 changes: who, what, before → after.</p>
      {error && <p role="alert" className="text-red">{error.message}</p>}
      {!data?.length ? (
        <p className="border-2 border-dashed border-muted bg-paper-2 p-6 text-muted">Nothing logged yet.</p>
      ) : (
        <div className="overflow-x-auto border-2 border-navy bg-paper-2 shadow-print">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-navy text-paper"><tr>{["When (IST)", "Who", "Action", "Record", "Change"].map((h) => <th key={h} scope="col" className="px-3 py-2">{h}</th>)}</tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id} className="border-t border-[#D9CDB2] align-top">
                  <td className="px-3 py-2 whitespace-nowrap">{fmt(r.at)}</td>
                  <td className="px-3 py-2">{r.actor ? who.get(r.actor) ?? "Unknown" : "System"}</td>
                  <td className="px-3 py-2 font-semibold">{r.action}</td>
                  <td className="px-3 py-2">{r.entity}</td>
                  <td className="px-3 py-2"><details><summary className="cursor-pointer">Show</summary><pre className="max-w-[60ch] overflow-x-auto text-xs whitespace-pre-wrap">{JSON.stringify(diff(r.before, r.after), null, 1)}</pre></details></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function diff(b: Record<string, unknown> | null, a: Record<string, unknown> | null) {
  if (!b || !a) return a ?? b;
  return Object.fromEntries(Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => [k, { before: b[k], after: a[k] }]));
}

export default function AuditPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><AuditPageContent /></Suspense>;
}
