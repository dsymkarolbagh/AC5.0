"use client";
import { useEffect, useRef } from "react";
import type { Links } from "@/lib/content";
import { LogoLink } from "@/components/Logo";
import { CacMenu } from "@/components/CacMenu";
import { mountStory } from "./engine";

/** The animated screen-print story (ported from story-intro.html). Client-only: canvas + requestAnimationFrame. */
export default function StoryIntro({ links, skipTo = "site" }: { links: Links; skipTo?: string }) {
  const story = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const play = useRef<HTMLButtonElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLSpanElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!story.current || !canvas.current || !play.current || !dots.current || !hint.current || !skip.current) return;
    return mountStory(
      { story: story.current, canvas: canvas.current, play: play.current, dots: dots.current, hint: hint.current, skip: skip.current },
      (reduced: boolean) => document.getElementById(skipTo)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }),
    );
  }, [skipTo]);

  return (
    <section id="story" ref={story} aria-label="The story of Augustine Championship">
      <div id="stage">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="brand" aria-label="Organisers">
          <LogoLink href={links.acInstagram} src="/logos/ac-web.png" alt="Augustine Championship 5.0 on Instagram" chip="AC 5.0" />
          <LogoLink href={links.dsymInstagram} src="/logos/dsym-web.png" alt="DSYM Karol Bagh on Instagram" chip="DSYM KAROL BAGH" />
          <CacMenu links={links} className="cac" chip="TECH: CAC" />
        </div>
        <div className="ctl">
          <button ref={play} type="button" aria-label="Pause story">❚❚</button>
          {/* chapter buttons are created by the engine from CHAPTERS */}
          <div className="dots" ref={dots} aria-label="Chapters" />
          <span className="hint" ref={hint}>Tap the scene for a trick</span>
          <button ref={skip} className="end" type="button">Skip intro ↓</button>
        </div>
      </div>
      <ol className="sr-only-x">
        <li>Every year, a ball rolls through Karol Bagh.</li>
        <li>Through the crowd, past the sari shops and chaat carts. 16 parish youth teams, one ball.</li>
        <li>It begins at St. Augustine&apos;s Forane Syro-Malabar Church, a Catholic parish in Karol Bagh, hosted by DSYM Karol Bagh.</li>
        <li>Five editions, from 1.0 to 5.0.</li>
        <li>Play with passion. Give with purpose. What the tournament raises goes to charity.</li>
        <li>Next stop: ClayGrounds By Plaza, Naraina Vihar, 24 January 2027.</li>
      </ol>
    </section>
  );
}
