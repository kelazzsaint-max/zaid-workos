import { tasks } from "#lib/data.ts";
import { punyaAkses } from "#lib/akses.ts";
import { catat } from "#lib/log.ts";
import { catatKeputusan } from "#lib/approvals.ts";

export function putuskan(
  user: any,
  taskId: number,
  decision: "Approved" | "Revision",
  version: unknown,
  reason: string | null
) {
  if (!user) {
    return { status: 401, body: { pesan: "Belum login" } };
  }

  const task = tasks.find((t) => t.id === taskId);
  if (!task || !punyaAkses(user, task.projectId)) {
    return { status: 404, body: { pesan: "Task tidak ditemukan" } };
  }

  if (user.role !== "Client") {
    return { status: 403, body: { pesan: "Hanya Client yang boleh memutuskan" } };
  }

  if (typeof version !== "number") {
    return { status: 400, body: { pesan: "version wajib diisi" } };
  }

  if (task.status !== "In Review") {
    return { status: 422, body: { pesan: "Hanya task In Review yang bisa diputuskan" } };
  }

  if (decision === "Revision" && !reason?.trim()) {
    return { status: 422, body: { pesan: "Alasan revisi wajib diisi" } };
  }

  if (version !== task.version) {
    return { status: 409, body: { pesan: "Data sudah berubah, muat ulang dulu" } };
  }

  const sebelum = task.status;
  task.status = decision;
  task.version = task.version + 1;

  catat({
    actorId: user.id,
    action: decision === "Approved" ? "approve task" : "minta revisi task",
    entityType: "Task",
    entityId: task.id,
    projectId: task.projectId,
    before: sebelum,
    after: decision
  });

  catatKeputusan({
    taskId: task.id,
    projectId: task.projectId,
    clientUserId: user.id,
    decision,
    reason: decision === "Revision" ? reason!.trim() : null
  });

  return { status: 200, body: task };
}