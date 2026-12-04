import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AdminNav } from "./AdminNav";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · AC 5.0" }, robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="paper min-h-screen">
      <header className="border-b-4 border-gold bg-navy">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-3 px-4 py-3 sm:px-[3vw]">
          <Link href="/" className="font-display text-2xl font-black text-paper no-underline">AC 5.0 <span className="text-gold">Admin</span></Link>
          <Suspense fallback={<span className="ml-auto text-sm text-muted-dk">Checking sign-in…</span>}>
            <AdminNav />
          </Suspense>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1240px] px-4 py-8 pb-28 sm:px-[3vw]">
        <Suspense fallback={<p className="text-muted">Loading…</p>}>{children}</Suspense>
      </main>
    </div>
  );
}
