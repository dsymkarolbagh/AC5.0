import { TopNav } from "@/components/site/Nav";

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <TopNav />
      <main id="main" className="paper min-h-[70vh]">{children}</main>
    </>
  );
}
