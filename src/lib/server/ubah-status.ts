import { eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { task } from './db/schema.ts';
import { ambilTugas } from './tugas.ts';
import { bolehOlehRole, bolehPindah } from '../status.ts';

type Pengguna = { id: number; role: string; clientId: number | null };

export async function ubahStatus(
	d1: D1Database,
	user: Pengguna,
	id: number,
	toStatus: string,
	version: unknown
) {
	const db = getDb(d1);

	const t = await ambilTugas(db, user, id);
	if (!t) return { status: 404, body: { pesan: 'Task tidak ditemukan' } };

	if (typeof version !== 'number') {
		return { status: 400, body: { pesan: 'version wajib diisi' } };
	}

	if (!bolehPindah(t.status, toStatus)) {
		return { status: 422, body: { pesan: 'Perpindahan status tidak sah' } };
	}

	if (
		!bolehOlehRole(user.role, t.status, toStatus) ||
		(user.role === 'Developer' && t.assigneeId !== user.id)
	) {
		return { status: 403, body: { pesan: 'Tidak boleh melakukan perpindahan ini' } };
	}

	if (version !== t.version) {
		return { status: 409, body: { pesan: 'Data sudah berubah, muat ulang dulu' } };
	}

	const sekarang = new Date().toISOString();

	const [, hasilUbah] = await d1.batch([
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				SELECT ?, 'ubah status task', 'Task', ?, ?, ?, ?, ?
				WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
			)
			.bind(user.id, t.id, t.projectId, t.status, toStatus, sekarang, t.id, version),
		d1
			.prepare(
				`UPDATE task SET status = ?, version = version + 1
				WHERE id = ? AND version = ?
				RETURNING id`
			)
			.bind(toStatus, t.id, version)
	]);

	if (hasilUbah.results.length === 0) {
		return { status: 409, body: { pesan: 'Data sudah berubah, muat ulang dulu' } };
	}

	const [baru] = await db.select().from(task).where(eq(task.id, t.id)).limit(1);
	return { status: 200, body: baru };
}
