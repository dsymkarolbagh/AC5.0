import { getDemoMode } from "@/lib/data";

/** Red banner on every page while demo data exists. */
export async function DemoBanner() {
  if (!(await getDemoMode())) return null;
  return (
    <div role="status" className="sticky top-0 z-50 bg-red px-4 py-2 text-center text-sm font-bold tracking-wide text-paper">
      DEMO MODE · sample teams and results, not the real tournament
    </div>
  );
}
