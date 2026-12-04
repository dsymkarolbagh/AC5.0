import { TopNav } from "@/components/site/Nav";
import { getSettings, showRegister } from "@/lib/data";
import { Footer } from "@/components/site/Footer";

export default async function MainLayout({ children }: LayoutProps<"/">) {
  const [s, reg] = await Promise.all([getSettings(), showRegister()]);
  return (
    <>
      <TopNav links={s.links} register={reg} />
      <main id="main" className="paper min-h-[70vh]">{children}</main>
      <Footer />
    </>
  );
}
