import { Suspense } from "react";
import { requireRole, ROLE_LABEL, MANAGER_DOMAIN, type Role } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { ResetButton, AddStaffForm } from "./UserForms";

async function UsersPageContent() {
  const me = await requireRole("super_admin");
  const admin = supabaseAdmin();
  const [{ data: list, error }, { data: profiles }, { data: teams }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 200 }),
    admin.from("profiles").select("id,role,display_name,team_id,must_change_password"),
    admin.from("teams").select("id,name"),
  ]);
  const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
  const teamName = new Map((teams ?? []).map((t) => [t.id, t.name]));
  const order: Role[] = ["super_admin", "score_admin", "form_admin", "team_manager"];
  const users = (list?.users ?? [])
    .map((u) => ({ id: u.id, email: u.email ?? "", last: u.last_sign_in_at, p: prof.get(u.id) }))
    .sort((a, b) => order.indexOf(a.p?.role ?? "team_manager") - order.indexOf(b.p?.role ?? "team_manager") || a.email.localeCompare(b.email));
  return (
    <>
      <h1 className="m-0 mb-2 font-display text-[clamp(36px,5vw,56px)] leading-none font-black text-navy uppercase">Users</h1>
      <p className="m-0 mb-6 max-w-[65ch] text-muted">Admin logins are made-up emails, not real inboxes. Reset a password here and pass it on privately; the person must pick their own at next sign-in.</p>
      {error && <p role="alert" className="text-red">{error.message}</p>}
      <div className="mb-10 overflow-x-auto border-2 border-navy bg-paper-2 shadow-print">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-navy text-paper"><tr>{["Login", "Role", "Team", "Last sign-in", ""].map((h, i) => <th key={i} scope="col" className="px-3 py-2">{h}</th>)}</tr></thead>
          <tbody>
            {users.map((u) => {
              const login = u.email.endsWith("@" + MANAGER_DOMAIN) ? u.email.split("@")[0] : u.email;
              return (
                <tr key={u.id} className="border-t border-[#D9CDB2]">
                  <td className="px-3 py-2 font-semibold">{login}{u.id === me.id && <span className="ml-2 text-xs text-muted">(you)</span>}</td>
                  <td className="px-3 py-2">{u.p ? ROLE_LABEL[u.p.role as Role] : <span className="text-red">No role</span>}{u.p?.must_change_password && <span className="ml-2 text-xs text-muted">must change password</span>}</td>
                  <td className="px-3 py-2">{u.p?.team_id ? teamName.get(u.p.team_id) ?? "—" : "—"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{u.last ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(u.last)) : "Never"}</td>
                  <td className="px-3 py-2"><ResetButton id={u.id} login={login} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2 className="m-0 mb-3 font-display text-3xl font-black text-navy">Add an admin</h2>
      <AddStaffForm />
    </>
  );
}

export default function UsersPage() {
  return <Suspense fallback={<p className="text-muted">Loading…</p>}><UsersPageContent /></Suspense>;
}
