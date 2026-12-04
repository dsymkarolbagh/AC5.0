import { TopNav } from "@/components/site/Nav";
import { getSettings } from "@/lib/data";
import { Footer } from "@/components/site/Footer";

export default async function MainLayout({ children }: LayoutProps<"/">) {
  const s = await getSettings();
  return (
    <>
      <TopNav links={s.links} />
      <main id="main" className="paper min-h-[70vh]">{children}</main>
      <Footer />
    </>
  );
}
