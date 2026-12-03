import { sessions } from "#lib/sessions.ts";
import { users } from "#lib/users.ts";

export async function handle({ event, resolve }) {
  const token = event.cookies.get("sesi");
  const userId = token ? sessions.get(token) : undefined;

  event.locals.user = users.find((u) => u.id === userId) ?? null;

  return resolve(event);
}