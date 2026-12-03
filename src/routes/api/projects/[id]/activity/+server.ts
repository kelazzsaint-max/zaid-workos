import { json } from "@sveltejs/kit";
import { punyaAkses } from "#lib/akses.ts";
import { daftarLog } from "#lib/log.ts";

export function GET({ params, locals }) {
  if (!locals.user) {
    return json({ pesan: "Belum login" }, { status: 401 });
  }

  const projectId = Number(params.id);

  if (!punyaAkses(locals.user, projectId)) {
    return json({ pesan: "Proyek tidak ditemukan" }, { status: 404 });
  }

  if (locals.user.role !== "Admin" && locals.user.role !== "PM") {
    return json({ pesan: "Role tidak boleh melihat audit log" }, { status: 403 });
  }

  return json(daftarLog(projectId));
}