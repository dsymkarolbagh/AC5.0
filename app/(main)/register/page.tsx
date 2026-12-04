import type { Metadata } from "next";
import { cacheTag } from "next/cache";
import { getCurrentEdition, getSettings, getSlotStatus, SITE_TAG } from "@/lib/data";
import { hasSupabase } from "@/lib/supabase/env";
import { supabasePublic } from "@/lib/supabase/public";
import { PageHead, Empty } from "@/components/site/PageHead";
import { waLink } from "@/lib/content";
import RegisterForm from "./RegisterForm";

export const metadata: Metadata = { title: "Register your team" };

async function currentEditionId() {
  "use cache";
  cacheTag(SITE_TAG);
  if (!hasSupabase()) return null;
  const { data } = await supabasePublic().from("editions").select("id").eq("is_current", true).maybeSingle();
  return data?.id ?? null;
}

const day = (iso: string | null, month: "short" | "long") =>
  iso ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month, year: "numeric" }).format(new Date(iso)) : "match day";

export default async function RegisterPage() {
  const [e, s, slots, editionId] = await Promise.all([getCurrentEdition(), getSettings(), getSlotStatus(), currentEditionId()]);
  const first = s.contact.name.split(" ")[0];
  if (!slots.open) {
    return (
      <>
        <PageHead kicker={`Augustine Championship ${e.number}`} title="Registration is closed" />
        <Empty title="Not taking new teams right now">
          <p className="m-0 mb-4">Ask {first} if you&apos;d like to be told when places open.</p>
          <a href={waLink(`Hi ${first}, we'd like to register a team for Augustine Championship ${e.number}`, s.contact.phone)} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center bg-red px-5 font-bold text-paper no-underline">WhatsApp {first}</a>
        </Empty>
      </>
    );
  }
  return (
    <RegisterForm
      editionId={editionId}
      editionNumber={e.number}
      matchDay={day(e.kickoffISO, "short")}
      matchDayLong={day(e.kickoffISO, "long")}
      initial={{ taken: slots.taken, cap: slots.cap, waiting: slots.waiting }}
      upiId={s.upiId}
      upiQrUrl={s.upiQrUrl}
      contact={s.contact}
    />
  );
}
