import { requireRole, ROLE_LABEL } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { SECTIONS } from "./nav";
import { NavLinks } from "./NavLinks";

export async function AdminNav() {
  const me = await requireRole("super_admin", "score_admin", "form_admin");
  const tabs = SECTIONS.filter((s) => s.roles.includes(me.role)).map((s) => ({ href: `/admin${s.slug ? "/" + s.slug : ""}`, label: s.label }));
  return (
    <>
      <span className="ml-auto text-sm text-[#C9D4E3]">{ROLE_LABEL[me.role]}<span className="hidden sm:inline"> · {me.email}</span></span>
      <form action={signOut}><button className="min-h-11 cursor-pointer border-2 border-paper bg-transparent px-3 text-sm font-semibold text-paper">Sign out</button></form>
      <NavLinks tabs={tabs} />
    </>
  );
}
