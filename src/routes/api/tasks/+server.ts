import { json } from "@sveltejs/kit";
import { tasks } from "#lib/data.ts";
import { punyaAkses } from "#lib/akses.ts";

export function GET({ locals }) {
  if (!locals.user) {
    return json({ pesan: "Belum login" }, { status: 401 });
  }

  const user = locals.user;
  const boleh = tasks.filter((t) => punyaAkses(user, t.projectId));

  return json(boleh);
}