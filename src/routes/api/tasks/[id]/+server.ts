import { json } from "@sveltejs/kit";
import { tasks } from "#lib/data.ts";
import { punyaAkses } from "#lib/akses.ts";

export function GET({ params, locals }) {
  if (!locals.user) {
    return json({ pesan: "Belum login" }, { status: 401 });
  }

  const id = Number(params.id);
  const task = tasks.find((t) => t.id === id);

  if (!task || !punyaAkses(locals.user, task.projectId)) {
    return json({ pesan: "Task tidak ditemukan" }, { status: 404 });
  }

  return json(task);
}