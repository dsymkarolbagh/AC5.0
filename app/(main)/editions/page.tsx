import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { PageHead } from "@/components/site/PageHead";
import { getEditions } from "@/lib/data";

export const metadata: Metadata = { title: "Editions", description: "Augustine Championship, edition by edition: 1.0 → 5.0." };

export default async function EditionsPage() {
  const list = [...(await getEditions())].reverse();
  return (
    <>
      <PageHead kicker="1.0 → 5.0" title="Five editions. Still growing." />
      <ul className="mx-auto grid max-w-[1240px] list-none grid-cols-2 gap-4 px-4 pb-16 sm:gap-6 sm:px-[5vw] md:grid-cols-3 lg:grid-cols-5">
        {list.map((e, i) => (
          <li key={e.number}>
            <Link href={`/editions/${e.number}`} className="group block text-navy no-underline">
              <span className="block border-2 border-navy bg-paper-2 p-1.5 shadow-print transition-transform group-hover:-translate-y-1">
                <Image src={e.banner} alt={`Augustine Championship ${e.number} poster`} width={900} height={1284} sizes="(min-width:1024px) 20vw, (min-width:768px) 30vw, 45vw" priority={i < 2} className="block h-auto w-full" />
              </span>
              <span className="mt-3 flex items-baseline justify-between gap-2">
                <b className="font-display text-3xl font-black">{e.number}</b>
                <span className="text-sm text-muted">{e.isCurrent ? "This year" : e.year ?? ""}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
