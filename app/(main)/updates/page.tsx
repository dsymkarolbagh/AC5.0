import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHead, Empty } from "@/components/site/PageHead";
import { LiveRefresh } from "@/components/LiveRefresh";
import { publicUpdates } from "@/lib/matches";
import { PushToggle } from "@/components/pwa/PushToggle";

export const metadata: Metadata = { title: "Updates" };

const when = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

async function Updates() {
  const notes = await publicUpdates();
  return (
    <div className="mx-auto max-w-[760px] px-4 pb-16 sm:px-[5vw]">
      <div className="mb-5">
        <PushToggle title="Updates on this phone" offText="Get a notification whenever the organisers post an update."
          onText="You'll get a notification for every new update." />
      </div>
      {(notes ?? []).length === 0 ? <Empty title="No updates yet">Announcements from DSYM Karol Bagh will be posted here.</Empty> : (
        <ol className="m-0 grid list-none gap-3 p-0">
          {(notes ?? []).map((n) => (
            <li key={n.id} className={`border-2 bg-paper-2 p-4 ${n.pinned ? "border-red shadow-[4px_4px_0_var(--red)]" : "border-navy shadow-print"}`}>
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                {n.pinned && <b className="bg-red px-1.5 py-0.5 text-paper">PINNED</b>}
                <time dateTime={n.created_at} className="text-muted">{when(n.created_at)}</time>
              </div>
              <h2 className="m-0 mb-1 font-display text-2xl leading-tight font-black text-navy">{n.title}</h2>
              <p className="m-0 whitespace-pre-line">{n.body}</p>
            </li>
          ))}
        </ol>
      )}
      <LiveRefresh tables={["notifications"]} />
    </div>
  );
}

export default function Page() {
  return (
    <>
      <PageHead kicker="From the organisers" title="Updates" />
      <Suspense fallback={<p className="mx-auto max-w-[760px] px-4 text-muted sm:px-[5vw]">Loading updates…</p>}><Updates /></Suspense>
    </>
  );
}
