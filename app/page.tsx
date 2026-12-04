import Link from "next/link";
import StoryIntro from "@/components/story/StoryIntro";
import { TopNav } from "@/components/site/Nav";
import { Footer } from "@/components/site/Footer";
import { Facts } from "@/components/home/Facts";
import { Countdown } from "@/components/home/Countdown";
import { LogoLink } from "@/components/Logo";
import { waLink } from "@/lib/content";
import { getCurrentEdition, getSettings, getTeams } from "@/lib/data";

export default async function Home() {
  const [e, s, teams] = await Promise.all([getCurrentEdition(), getSettings(), getTeams()]);
  const first = s.contact.name.split(" ")[0];
  return (
    <>
      <StoryIntro links={s.links} skipTo="site" />
      <TopNav links={s.links} />
      <main id="main">
        {/* hero: as on story-intro.html */}
        <section id="site" className="scroll-mt-16 bg-navy px-4 py-[clamp(40px,7vw,96px)] sm:px-[5vw]">
          <div className="mx-auto max-w-[1240px]">
            <div className="mb-[18px] flex items-center gap-3.5">
              <LogoLink href={s.links.acInstagram} src="/logos/ac-web.png" alt="Augustine Championship 5.0 on Instagram" chip="AC 5.0" height={64} />
              <LogoLink href={s.links.dsymInstagram} src="/logos/dsym-web.png" alt="DSYM Karol Bagh on Instagram" chip="DSYM KAROL BAGH" height={64} />
            </div>
            <h1 className="m-0 mb-3.5 font-display text-[clamp(44px,8vw,96px)] leading-[.95] font-black text-balance text-paper">
              Augustine Championship <span className="text-gold">{e.number}</span>
            </h1>
            <p className="m-0 mb-7 max-w-[60ch] text-[clamp(17px,2vw,20px)] text-[#C9D4E3]">
              {e.tagline} Sixteen youth teams from parishes across Delhi, one day of 6-a-side football, and every rupee the tournament raises goes to charity.
            </p>
            <div className="mb-7"><Facts edition={e} teams={teams} teamCap={s.teamCap} calendarEndISO={s.calendarEndISO} /></div>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="inline-flex min-h-12 items-center border-2 border-red bg-red px-[22px] py-3 font-bold text-paper no-underline">Register your team</Link>
              <a href={waLink(`Hi ${first}, I'd like to support Augustine Championship ${e.number}`, s.contact.phone)} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center border-2 border-paper px-[22px] py-3 font-bold text-paper no-underline">
                Sponsor or donate · {s.contact.display}
              </a>
            </div>
          </div>
        </section>

        {/* countdown */}
        {e.kickoffISO && (
          <section aria-labelledby="cdH" className="paper px-4 py-14 sm:px-[5vw]">
            <div className="mx-auto max-w-[1240px]">
              <h2 id="cdH" className="m-0 mb-6 font-display text-[clamp(32px,5vw,56px)] leading-none font-black uppercase misreg">Kick-off in</h2>
              <Countdown targetISO={e.kickoffISO} />
            </div>
          </section>
        )}
        <div className="bands" aria-hidden="true" />

        {/* about */}
        <section aria-labelledby="aboutH" className="paper px-4 py-14 sm:px-[5vw]">
          <div className="mx-auto grid max-w-[1240px] items-start gap-10 md:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 id="aboutH" className="m-0 mb-4 font-display text-[clamp(32px,5vw,56px)] leading-none font-black uppercase">Sport. Community. Generosity.</h2>
              <p className="m-0 max-w-[60ch] text-lg text-navy">
                A celebration of sport, community and generosity bringing together youth teams from parishes across the Delhi region to promote fellowship, teamwork and sportsmanship, while what the tournament raises goes to charity.
              </p>
              <ul className="mt-6 grid list-none gap-3 p-0 sm:grid-cols-3">
                {[["16", "teams · a parish can enter more than one"], ["6", "a side · 4 groups + knockouts"], ["31", "matches on one pitch, one day"]].map(([n, t]) => (
                  <li key={n} className="border-2 border-navy bg-paper-2 p-4 shadow-print">
                    <b className="block font-display text-5xl leading-none font-black text-red">{n}</b>
                    <span className="text-sm text-muted">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <figure className="m-0 border-2 border-navy bg-paper-2 p-2 shadow-print">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.banner} alt={`Augustine Championship ${e.number} poster`} width={900} height={1284} loading="lazy" className="block h-auto w-full" />
            </figure>
          </div>
        </section>

        {/* community & charity */}
        <section aria-labelledby="charityH" className="bg-navy px-4 py-14 sm:px-[5vw]">
          <div className="mx-auto max-w-[1240px]">
            <h2 id="charityH" className="m-0 mb-3 font-display text-[clamp(32px,5vw,56px)] leading-none font-black text-paper uppercase">Give with purpose</h2>
            <p className="m-0 mb-8 max-w-[60ch] text-[#C9D4E3]">
              {e.charityCause ? <>This year the tournament supports <b className="text-gold">{e.charityCause}</b>.</> : <>What the tournament raises goes to charity. This year&apos;s cause will be announced soon.</>}
            </p>
            <ul className="grid list-none gap-4 p-0 md:grid-cols-3">
              {[
                { t: "Attend & cheer", d: "Come to ClayGrounds on match day and back the parish teams.", m: "Hi Shaun, I'd like to come and cheer at Augustine Championship 5.0. Could you share the details?" },
                { t: "Sponsor the event", d: "Put your business behind a day of youth football in Delhi.", m: "Hi Shaun, I'd like to sponsor Augustine Championship 5.0." },
                { t: "Contribute to the charity", d: "Give directly to this year's cause.", m: "Hi Shaun, I'd like to contribute to the Augustine Championship 5.0 charity." },
              ].map((c) => (
                <li key={c.t} className="flex flex-col border-2 border-paper bg-navy-2 p-5 shadow-[4px_4px_0_var(--red)]">
                  <h3 className="m-0 mb-2 font-display text-3xl font-black text-gold">{c.t}</h3>
                  <p className="m-0 mb-5 flex-1 text-[#C9D4E3]">{c.d}</p>
                  <a href={waLink(c.m.replace("Shaun", first), s.contact.phone)} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center justify-center bg-red px-4 font-bold text-paper no-underline">WhatsApp {first}</a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* gallery */}
        <section aria-labelledby="galH" className="paper px-4 py-14 sm:px-[5vw]">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-end justify-between gap-6">
            <div>
              <h2 id="galH" className="m-0 mb-2 font-display text-[clamp(32px,5vw,56px)] leading-none font-black uppercase">Match photos &amp; videos</h2>
              <p className="m-0 text-muted">Every edition, from 1.0 to today.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={s.links.gallery} target="_blank" rel="noopener" className="inline-flex min-h-12 items-center border-2 border-navy bg-navy px-5 font-bold text-paper no-underline shadow-[4px_4px_0_var(--red)]">Open the gallery ↗</a>
              <Link href="/editions" className="inline-flex min-h-12 items-center border-2 border-navy px-5 font-bold text-navy no-underline">Editions 1.0 → 5.0</Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
