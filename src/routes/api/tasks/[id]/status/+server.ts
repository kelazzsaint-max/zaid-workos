import { json } from "@sveltejs/kit";
import { tasks } from "#lib/data.ts";
import { bolehPindah, bolehOlehRole } from "#lib/status.ts";
import { punyaAkses } from "#lib/akses.ts";
import { catat } from "#lib/log.ts";

export async function PATCH({ params, request, locals }) {
  if (!locals.user) {
   return json({ pesan: "Belum login" }, { status: 401 });
  }
  const id = Number(params.id);
  const task = tasks.find((t) => t.id === id);

  if (!task || !punyaAkses(locals.user, task.projectId)) {
    return json({ pesan: "Task tidak ditemukan" }, { status: 404 });
  }

  const body = await request.json();
  const toStatus = String(body.toStatus);
  const version = body.version;                       

  if (typeof version !== "number") {                  
    return json({ pesan: "version wajib diisi" }, { status: 400 });
  }

  if (!bolehPindah(task.status, toStatus)) {
    return json({ pesan: "Perpindahan status tidak sah" }, { status: 422 });
  }

  if (!bolehOlehRole(locals.user.role, task.status, toStatus)) {
    return json({ pesan: "Role tidak boleh melakukan perpindahan ini" }, { status: 403 });
  }

  if (version !== task.version) {                     
    return json({ pesan: "Data sudah berubah, muat ulang dulu" }, { status: 409 });
  }

  const sebelum = task.status;
  task.status = toStatus;
  task.version = task.version + 1;

  catat({
    actorId: locals.user.id,
    action: "ubah status task",
    entityType: "Task",
    entityId: task.id,
    projectId: task.projectId,
    before: sebelum,
    after: toStatus
  });

  return json(task);
}