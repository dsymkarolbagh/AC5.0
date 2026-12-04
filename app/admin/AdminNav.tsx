import { requireRole, ROLE_LABEL } from "@/lib/auth";
import { signOut } from "@/app/(auth)/actions";
import { SECTIONS } from "./nav";
import { NavLinks } from "./NavLinks";

export async function AdminNav() {
  const me = await requireRole("super_admin", "score_admin", "form_admin");
  const tabs = SECTIONS.filter((s) => s.roles.includes(me.role)).map((s) => ({ href: `/admin${s.slug ? "/" + s.slug : ""}`, label: s.label }));
  return (
    <>
      <span className="ml-auto hidden text-sm text-[#C9D4E3] sm:inline">{ROLE_LABEL[me.role]} · {me.email}</span>
      <form action={signOut} className="ml-auto sm:ml-0"><button className="min-h-11 cursor-pointer border-2 border-paper bg-transparent px-3 text-sm font-semibold text-paper">Sign out</button></form>
      <NavLinks tabs={tabs} />
    </>
  );
}
