import Link from "next/link";
import { waLink } from "@/lib/content";
import { getSettings } from "@/lib/data";
import { CacMenu } from "@/components/CacMenu";
import { InstallButton } from "@/components/pwa/InstallApp";

export async function Footer() {
  const s = await getSettings();
  const c = s.contact;
  return (
    <footer className="bg-navy px-4 pt-10 pb-28 text-[#C9D4E3] sm:px-[5vw] md:pb-12">
      <div className="mx-auto grid max-w-[1240px] gap-8 md:grid-cols-[1fr_auto]">
        <div>
          <p className="m-0 mb-2 font-display text-2xl font-black text-paper">Questions? Talk to {c.name.split(" ")[0]}.</p>
          <p className="m-0 mb-4 text-sm">{c.name} · {c.display}</p>
          <div className="flex flex-wrap gap-3">
            <a href={`tel:${c.phone}`} className="inline-flex min-h-12 items-center border-2 border-paper px-5 font-bold text-paper no-underline">Call</a>
            <a href={waLink(`Hi ${c.name.split(" ")[0]}, I have a question about Augustine Championship 5.0`, c.phone)} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center border-2 border-red bg-red px-5 font-bold text-paper no-underline">WhatsApp</a>
          </div>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap content-start gap-x-5 gap-y-2 text-sm">
          <Link href="/updates" className="text-paper">Updates</Link>
          <a href={s.links.gallery} target="_blank" rel="noopener" className="text-paper">Photos &amp; videos</a>
          <Link href="/login" className="text-paper">Team Manager login</Link>
          <InstallButton className="cursor-pointer border-0 bg-transparent p-0 text-sm text-paper underline" />
        </nav>
      </div>
      <div className="mx-auto mt-8 flex max-w-[1240px] items-center gap-2.5 text-sm">
        Tech support by <CacMenu links={s.links} chip="CAC" height={36} up />
      </div>
    </footer>
  );
}
