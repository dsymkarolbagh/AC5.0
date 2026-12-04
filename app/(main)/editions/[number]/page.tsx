import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { fmtIST } from "@/lib/content";
import { getEditions } from "@/lib/data";

export async function generateStaticParams() {
  return (await getEditions()).map((e) => ({ number: e.number }));
}

export async function generateMetadata({ params }: PageProps<"/editions/[number]">): Promise<Metadata> {
  const { number } = await params;
  const e = (await getEditions()).find((x) => x.number === number);
  return e ? { title: `Edition ${e.number}`, openGraph: { images: [e.banner] } } : {};
}

export default async function EditionPage({ params }: PageProps<"/editions/[number]">) {
  const { number } = await params;
  const all = await getEditions();
  const e = all.find((x) => x.number === number);
  if (!e) notFound();
  const idx = all.indexOf(e);
  const prev = all[idx - 1], next = all[idx + 1];
  const r = e.results;
  return (
    <div className="mx-auto grid max-w-[1240px] items-start gap-10 px-4 py-10 sm:px-[5vw] md:grid-cols-[minmax(0,420px)_1fr]">
      <div className="border-2 border-navy bg-paper-2 p-2 shadow-print">
        <Image src={e.banner} alt={`Augustine Championship ${e.number} poster`} width={900} height={1284} sizes="(min-width:768px) 420px, 100vw" priority className="block h-auto w-full" />
      </div>
      <div>
        <p className="m-0 mb-2 text-sm font-bold tracking-[.14em] text-red uppercase">{e.isCurrent ? "This year" : "Past edition"}</p>
        <h1 className="m-0 mb-4 font-display text-[clamp(44px,8vw,96px)] leading-[.95] font-black text-navy uppercase misreg">Edition {e.number}</h1>
        {e.kickoffISO && (
          <p className="m-0 mb-2 text-lg">{fmtIST(e.kickoffISO, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}{e.venue ? ` · ${e.venue}, ${e.venueArea}` : ""}</p>
        )}
        {e.tagline && <p className="m-0 mb-6 text-lg text-muted">{e.tagline}</p>}
        <h2 className="m-0 mt-6 mb-3 font-display text-3xl font-black text-navy">Results</h2>
        {r && (r.champion || r.runnerUp || r.goldenBoot) ? (
          <dl className="grid gap-3 sm:grid-cols-3">
            {[["Champions", r.champion], ["Runners-up", r.runnerUp], ["Golden Boot", r.goldenBoot]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="border-2 border-navy bg-paper-2 p-4 shadow-print"><dt className="text-sm text-muted">{k}</dt><dd className="m-0 font-display text-2xl font-black text-navy">{v}</dd></div>
            ))}
          </dl>
        ) : (
          <p className="m-0 border-2 border-dashed border-muted bg-paper-2 p-4 text-muted">{e.isCurrent ? "Results appear here as the matches are played." : "Results for this edition have not been entered yet."}</p>
        )}
        <nav aria-label="Other editions" className="mt-10 flex flex-wrap gap-3">
          {prev && <Link href={`/editions/${prev.number}`} className="inline-flex min-h-12 items-center border-2 border-navy px-5 font-bold text-navy no-underline">← {prev.number}</Link>}
          <Link href="/editions" className="inline-flex min-h-12 items-center border-2 border-navy px-5 font-bold text-navy no-underline">All editions</Link>
          {next && <Link href={`/editions/${next.number}`} className="inline-flex min-h-12 items-center border-2 border-navy bg-navy px-5 font-bold text-paper no-underline">{next.number} →</Link>}
        </nav>
      </div>
    </div>
  );
}
