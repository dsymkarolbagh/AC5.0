import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { SECTIONS } from "../nav";

export function generateStaticParams() {
  return SECTIONS.filter((s) => s.phase).map((s) => ({ section: s.slug }));
}

async function SectionPageContent({ params }: PageProps<"/admin/[section]">) {
  const { section } = await params;
  const s = SECTIONS.find((x) => x.slug === section && x.phase);
  if (!s) notFound();
  await requireRole(...s.roles);
  return (
    <>
      <h1 className="m-0 mb-4 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">{s.label}</h1>
      <div className="border-2 border-dashed border-muted bg-paper-2 p-6 text-muted">
        <p className="m-0 mb-2 font-semibold text-navy">Coming in phase {s.phase}.</p>
        <p className="m-0">{s.blurb}</p>
      </div>
    </>
  );
}

export default function SectionPage(props: PageProps<"/admin/[section]">) {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><SectionPageContent {...props} /></Suspense>;
}
