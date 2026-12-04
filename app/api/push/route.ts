import { pushNotification } from "@/lib/push";

/**
 * Called by the database (pg_net) whenever a notification is created. It only takes an id: the notification is
 * read from the database and sent once, so a stray call cannot send anything new or send twice.
 */
export async function POST(req: Request) {
  const { id } = (await req.json().catch(() => ({}))) as { id?: unknown };
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  return Response.json(await pushNotification(id));
}
