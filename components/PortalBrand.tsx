import Image from "next/image";
import Link from "next/link";

/** AC crest + portal name; tapping it goes to the public home page without signing out. */
export function PortalBrand({ label }: { label: string }) {
  return (
    <Link href="/" aria-label={`Augustine Championship home page (you stay signed in to the ${label})`}
      className="inline-flex min-h-11 items-center gap-2.5 font-display text-2xl font-black text-paper no-underline">
      <Image src="/logos/ac-web.png" alt="" width={43} height={48} className="h-12 w-auto shrink-0" priority />
      <span className="leading-none">AC 5.0 <span className="text-gold">{label}</span>
        <span className="mt-0.5 block font-sans text-xs font-semibold tracking-normal text-[#C9D4E3] normal-case">← Home page</span>
      </span>
    </Link>
  );
}
