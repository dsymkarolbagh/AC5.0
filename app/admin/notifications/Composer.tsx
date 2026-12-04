"use client";
import { useActionState, useState } from "react";
import { Field, Notice, Submit, inputCls } from "@/components/ui/Form";
import { sendNotice, type WaLink } from "./actions";

type Opt = { id: string; name: string };
const TEMPLATES: Record<string, { label: string; title: string; body: string }> = {
  "": { label: "No template", title: "", body: "" },
  refreshments: { label: "Refreshments ready", title: "Refreshments ready", body: "Collect your team's refreshments at the desk before 11:00." },
  payment_due: { label: "Payment due", title: "₹2,500 balance pending", body: "Your ₹2,500 balance is still pending. Our volunteers will contact you to arrange it (cash or UPI)." },
  document: { label: "Missing / rejected document", title: "Documents still needed", body: "Some of your documents are missing or were rejected. Open your team page and upload them." },
  lineup: { label: "Submit lineup", title: "Submit your lineup", body: "Pick your 6 starters and goalkeeper for your next match. Lineups lock 15 minutes before kick-off." },
  schedule: { label: "Schedule change", title: "Schedule change", body: "Your match time has changed. Check Fixtures for the new time." },
};

export function WaList({ links }: { links: WaLink[] }) {
  if (!links.length) return null;
  return (
    <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
      {links.map((l) => (
        <li key={l.href}><a href={l.href} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center bg-[#1E6B4E] px-3 text-sm font-bold text-paper no-underline">WhatsApp · {l.team}</a></li>
      ))}
    </ul>
  );
}

export function Composer({ teams, groups, missing }: { teams: Opt[]; groups: Opt[]; missing: Record<string, string[]> }) {
  const [state, action] = useActionState(sendNotice, undefined);
  const [audience, setAudience] = useState("all_teams");
  const [target, setTarget] = useState("");
  const [template, setTemplate] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const fill = (tpl: string, tgt = target) => {
    const t = TEMPLATES[tpl];
    setTitle(t.title);
    const miss = audience === "team" && tgt ? missing[tgt] : undefined;
    setBody(tpl === "document" && miss?.length ? `Still needed: ${miss.join("; ")}. Open your team page and upload them.` : t.body);
  };

  return (
    <form action={action} className="grid gap-4 self-start border-2 border-navy bg-paper-2 p-4 shadow-print" onSubmit={() => setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0)}>
      <h2 className="m-0 font-display text-3xl font-black text-navy uppercase">New message</h2>
      <Notice state={state} />
      {state?.wa && <WaList links={state.wa} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Send to" htmlFor="audience">
          <select id="audience" name="audience" className={inputCls} value={audience} onChange={(e) => { setAudience(e.target.value); setTarget(""); }}>
            <option value="public">Everyone (public Updates page)</option>
            <option value="all_teams">All team managers</option>
            <option value="group">One group</option>
            <option value="team">One team</option>
          </select>
        </Field>
        {audience === "group" && (
          <Field label="Group" htmlFor="target">
            <select id="target" name="target" required className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Choose…</option>
              {groups.map((g) => <option key={g.id} value={g.id}>Group {g.name}</option>)}
            </select>
          </Field>
        )}
        {audience === "team" && (
          <Field label="Team" htmlFor="target">
            <select id="target" name="target" required className={inputCls} value={target} onChange={(e) => { setTarget(e.target.value); if (template === "document") fill("document", e.target.value); }}>
              <option value="">Choose…</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}{missing[t.id]?.length ? " · documents missing" : ""}</option>)}
            </select>
          </Field>
        )}
      </div>

      {audience !== "public" && (
        <Field label="Template" htmlFor="template" hint="Fills in the title and message; you can still edit them.">
          <select id="template" name="template" className={inputCls} value={template} onChange={(e) => { setTemplate(e.target.value); fill(e.target.value); }}>
            {Object.entries(TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
          </select>
        </Field>
      )}

      <Field label="Title" htmlFor="title">
        <input id="title" name="title" required maxLength={120} className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Message" htmlFor="body">
        <textarea id="body" name="body" required maxLength={5000} rows={4} className={`${inputCls} py-2`} value={body} onChange={(e) => setBody(e.target.value)} />
      </Field>

      {audience === "public" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex min-h-11 items-center gap-2 font-semibold text-navy"><input type="checkbox" name="pinned" className="size-5 accent-red" /> Pin on the home page</label>
          <Field label="Hide after (optional, IST)" htmlFor="expires"><input id="expires" name="expires" type="datetime-local" className={inputCls} /></Field>
        </div>
      ) : (
        <label className="flex min-h-11 items-center gap-2 font-semibold text-navy"><input type="checkbox" name="whatsapp" defaultChecked className="size-5 accent-red" /> Also give me WhatsApp links to each team representative</label>
      )}
      <div><Submit pending="Sending…">{audience === "public" ? "Post announcement" : "Send to managers"}</Submit></div>
    </form>
  );
}
