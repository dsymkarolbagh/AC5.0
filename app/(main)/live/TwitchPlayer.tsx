"use client";
import { useState } from "react";

/** Twitch player and chat, loaded only when asked for (saves mobile data). `parent` must be this site's domain. */
export function TwitchPlayer({ channel, parent, live }: { channel: string; parent: string; live: boolean }) {
  const [play, setPlay] = useState(false);
  const [chat, setChat] = useState(false);
  const q = `parent=${encodeURIComponent(parent)}`;
  return (
    <div className="grid gap-3">
      <div className="relative aspect-video w-full overflow-hidden border-2 border-navy bg-navy shadow-print">
        {play ? (
          <iframe title={`Twitch stream: ${channel}`} src={`https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&${q}&autoplay=true&muted=false`}
            allow="autoplay; fullscreen" allowFullScreen className="absolute inset-0 size-full border-0" />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="absolute inset-0 flex size-full cursor-pointer flex-col items-center justify-center gap-3 border-0 bg-navy text-paper">
            <span aria-hidden="true" className="flex size-20 items-center justify-center rounded-full bg-red text-4xl shadow-[4px_4px_0_var(--gold)]">▶</span>
            <span className="font-display text-2xl font-black uppercase">{live ? "Watch live" : "Open the stream"}</span>
            <span className="text-sm text-[#C9D4E3]">twitch.tv/{channel} · uses mobile data</span>
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setChat((c) => !c)} aria-expanded={chat}
          className="inline-flex min-h-11 cursor-pointer items-center border-2 border-navy bg-paper px-4 text-sm font-semibold text-navy">{chat ? "Hide chat" : "Show chat"}</button>
        <a href={`https://www.twitch.tv/${encodeURIComponent(channel)}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center border-2 border-navy bg-paper px-4 text-sm font-semibold text-navy no-underline">Open in Twitch app</a>
      </div>
      {chat && (
        <iframe title="Twitch chat" src={`https://www.twitch.tv/embed/${encodeURIComponent(channel)}/chat?${q}`} className="h-[420px] w-full border-2 border-navy bg-paper" />
      )}
    </div>
  );
}
