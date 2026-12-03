"use client";
import { useState } from "react";

/** A logo image that falls back to a small text chip if the file is missing. */
export function LogoImg({ src, alt, chip, height }: { src: string; alt: string; chip: string; height?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="chip">{chip}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} style={height ? { height, width: "auto" } : undefined} onError={() => setFailed(true)} />
  );
}

/** Every logo is a link that opens in a new tab. */
export function LogoLink({ href, src, alt, chip, height, className = "" }: { href: string; src: string; alt: string; chip: string; height?: number; className?: string }) {
  return (
    <a className={`lk ${className}`} href={href} target="_blank" rel="noopener">
      <LogoImg src={src} alt={alt} chip={chip} height={height} />
    </a>
  );
}
