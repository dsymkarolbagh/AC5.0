export function PageHead({ kicker, title, children }: { kicker?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1240px] px-4 pt-10 pb-6 sm:px-[5vw]">
      {kicker && <p className="m-0 mb-2 text-sm font-bold tracking-[.14em] text-red uppercase">{kicker}</p>}
      <h1 className="m-0 font-display text-[clamp(40px,7vw,80px)] leading-[.95] font-black text-navy uppercase misreg">{title}</h1>
      {children && <div className="mt-3 max-w-[60ch] text-lg text-muted">{children}</div>}
    </div>
  );
}

/** Empty state panel, flat print card. */
export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[1240px] px-4 pb-16 sm:px-[5vw]">
      <div className="border-2 border-navy bg-paper-2 p-6 shadow-print">
        <h2 className="m-0 mb-2 font-display text-3xl font-black text-navy">{title}</h2>
        <div className="text-muted">{children}</div>
      </div>
    </div>
  );
}
