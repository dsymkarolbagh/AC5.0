import Link from "next/link";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main id="main" className="paper min-h-[80vh] px-4 py-10 sm:px-[5vw]">
      <div className="mx-auto max-w-[460px]">
        <Link href="/" className="mb-8 inline-flex min-h-11 items-center font-semibold text-navy">← Back to the site</Link>
        {children}
      </div>
    </main>
  );
}
