import { Suspense } from "react";
import Link from "next/link";
import { requireRole, ROLE_LABEL } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { SECTIONS } from "./nav";
import { WipeDemo } from "./WipeDemo";

async function AdminHomeContent() {
  const me = await requireRole("super_admin", "score_admin", "form_admin");
  const sb = await supabaseServer();
  const [{ data: slot }, { data: demo }] = await Promise.all([
    sb.from("editions").select("id").eq("is_current", true).maybeSingle()
      .then(({ data: ed }) => sb.from("public_slot_status").select("taken,cap,waiting").eq("edition_id", ed?.id ?? "").maybeSingle()),
    sb.rpc("demo_data_exists"),
  ]);
  const tabs = SECTIONS.filter((s) => s.slug && s.roles.includes(me.role));
  return (
    <>
      <h1 className="m-0 mb-1 font-display text-[clamp(40px,6vw,64px)] leading-none font-black text-navy uppercase misreg">Hello, {ROLE_LABEL[me.role]}</h1>
      <p className="m-0 mb-8 text-muted">Signed in as {me.email}.</p>
      {demo === true && me.role === "super_admin" && <WipeDemo />}
      <ul className="mb-8 grid list-none gap-3 p-0 sm:grid-cols-3">
        <li className="border-2 border-navy bg-paper-2 p-4 shadow-print"><b className="block font-display text-5xl font-black text-red">{slot?.taken ?? 0}<span className="text-2xl text-navy"> / {slot?.cap ?? 16}</span></b><span className="text-sm text-muted">places taken</span></li>
        <li className="border-2 border-navy bg-paper-2 p-4 shadow-print"><b className="block font-display text-5xl font-black text-navy">{slot?.waiting ?? 0}</b><span className="text-sm text-muted">teams on the waitlist</span></li>
      </ul>
      <ul className="grid list-none gap-4 p-0 md:grid-cols-2 lg:grid-cols-3">
        {tabs.map((s) => (
          <li key={s.slug}>
            <Link href={`/admin/${s.slug}`} className="block h-full border-2 border-navy bg-paper-2 p-5 text-navy no-underline shadow-print hover:-translate-y-0.5">
              <b className="block font-display text-2xl font-black">{s.label}</b>
              <span className="text-sm text-muted">{s.blurb || "Ready now."}{s.phase ? ` Arrives in phase ${s.phase}.` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function AdminHome() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><AdminHomeContent /></Suspense>;
}
