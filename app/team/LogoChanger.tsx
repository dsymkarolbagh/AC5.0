"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { changeLogo } from "./actions";

const MB = 1024 * 1024;
const btn = "inline-flex min-h-11 cursor-pointer items-center justify-center border-2 border-navy px-4 text-sm font-bold";

/** The team logo on the manager's page: tap it to pick a new image, crop it to a square and save. */
export function LogoChanger({ url, name }: { url: string | null; name: string }) {
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const st = useRef({ img: null as HTMLImageElement | null, zoom: 1, min: 1, ox: 0, oy: 0, drag: null as null | { x: number; y: number; ox: number; oy: number } });
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [shown, setShown] = useState(url);
  const [pending, start] = useTransition();

  const draw = useCallback(() => {
    const c = canvas.current, s = st.current;
    if (!c || !s.img) return;
    const g = c.getContext("2d")!, w = s.img.width * s.zoom, h = s.img.height * s.zoom;
    s.ox = Math.min(0, Math.max(512 - w, s.ox)); s.oy = Math.min(0, Math.max(512 - h, s.oy));
    g.fillStyle = "#F2E8D2"; g.fillRect(0, 0, 512, 512);
    g.drawImage(s.img, s.ox, s.oy, w, h);
  }, []);
  useEffect(() => { if (open) draw(); }, [open, draw]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return setMsg({ error: "Pick a PNG, JPG or WebP image." });
    if (f.size > 8 * MB) return setMsg({ error: "That image is over 8 MB. Please pick a smaller one." });
    const img = new Image(), u = URL.createObjectURL(f);
    img.onload = () => {
      const s = st.current, min = 512 / Math.min(img.width, img.height);
      Object.assign(s, { img, zoom: min, min, ox: (512 - img.width * min) / 2, oy: (512 - img.height * min) / 2 });
      setZoom(1); setMsg({}); setOpen(true);
    };
    img.onerror = () => setMsg({ error: "Could not read that image." });
    img.src = u;
  }

  function onZoom(v: number) {
    const s = st.current, prev = s.zoom, next = s.min * v;
    s.ox = 256 - ((256 - s.ox) * next) / prev; s.oy = 256 - ((256 - s.oy) * next) / prev; s.zoom = next;
    setZoom(v); draw();
  }

  function save() {
    canvas.current!.toBlob((b) => {
      if (!b) return setMsg({ error: "Could not prepare the logo." });
      const fd = new FormData();
      fd.set("logo", new File([b], "logo.webp", { type: b.type || "image/webp" }));
      start(async () => {
        const r = await changeLogo(fd);
        if (r?.error) return setMsg({ error: r.error });
        setShown(URL.createObjectURL(b)); setOpen(false); setMsg({ ok: "Logo updated." });
      });
    }, "image/webp", 0.85);
  }

  return (
    <div className="grid justify-items-center gap-1">
      <button type="button" onClick={() => input.current?.click()} title="Change logo" aria-label={`Change the ${name} logo`}
        className="group relative size-[72px] cursor-pointer border-2 border-navy bg-paper p-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown ? <img src={shown} alt="" width={72} height={72} className="size-full object-cover" /> : <span className="text-xs font-bold text-navy">Add logo</span>}
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 bg-navy/85 py-0.5 text-[10px] font-bold text-paper opacity-90 group-hover:opacity-100">CHANGE</span>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" onChange={pick} className="sr-only" tabIndex={-1} aria-hidden="true" />
      {msg.ok && <span role="status" className="text-xs font-semibold text-[#1E6B4E]">{msg.ok}</span>}
      {msg.error && <span role="alert" className="max-w-40 text-center text-xs font-semibold text-red">{msg.error}</span>}

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="lgH" className="fixed inset-0 z-50 grid place-items-center bg-navy/70 p-4">
          <div className="grid w-full max-w-sm gap-3 border-2 border-navy bg-paper p-4 shadow-print">
            <h2 id="lgH" className="m-0 font-display text-2xl font-black text-navy uppercase">New team logo</h2>
            <canvas ref={canvas} width={512} height={512} aria-label="Drag to move the logo" className="aspect-square w-full cursor-move touch-none border-2 border-navy"
              onPointerDown={(e) => { const s = st.current; s.drag = { x: e.clientX, y: e.clientY, ox: s.ox, oy: s.oy }; e.currentTarget.setPointerCapture(e.pointerId); }}
              onPointerMove={(e) => { const s = st.current; if (!s.drag) return; const r = 512 / e.currentTarget.clientWidth; s.ox = s.drag.ox + (e.clientX - s.drag.x) * r; s.oy = s.drag.oy + (e.clientY - s.drag.y) * r; draw(); }}
              onPointerUp={() => { st.current.drag = null; }} />
            <label className="grid gap-1 text-sm font-semibold text-navy">Zoom
              <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => onZoom(Number(e.target.value))} className="accent-red" />
            </label>
            <p className="m-0 text-xs text-muted">Drag to position. The logo shows on Fixtures, Tables and the teams list.</p>
            <div className="flex gap-2">
              <button type="button" onClick={save} disabled={pending} className={`${btn} flex-1 bg-red text-paper disabled:opacity-60`}>{pending ? "Saving…" : "Save logo"}</button>
              <button type="button" onClick={() => setOpen(false)} className={`${btn} bg-paper text-navy`}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
