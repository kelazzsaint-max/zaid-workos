import { eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { project, task } from './db/schema.ts';
import { ambilTugas } from './tasks.ts';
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

	const perintah = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				SELECT ?, 'ubah status task', 'Task', ?, ?, ?, ?, ?
				WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
			)
			.bind(user.id, t.id, t.projectId, t.status, toStatus, sekarang, t.id, version)
	];

	if (toStatus === 'In Review') {
		const [p] = await db.select().from(project).where(eq(project.id, t.projectId)).limit(1);
		perintah.push(
			d1
				.prepare(
					`INSERT INTO notification (user_id, message, is_read, created_at)
					SELECT u.id, ?, 0, ?
					FROM "user" u
					WHERE u.role = 'Client' AND u.client_id = ?
					AND EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
				)
				.bind(`Task siap direview: ${t.title}`, sekarang, p.clientId, t.id, version)
		);
	}

	perintah.push(
		d1
			.prepare(
				`UPDATE task SET status = ?, version = version + 1
				WHERE id = ? AND version = ?
				RETURNING id`
			)
			.bind(toStatus, t.id, version)
	);

	const hasil = await d1.batch(perintah);
	if (hasil[hasil.length - 1].results.length === 0) {
		return { status: 409, body: { pesan: 'Data sudah berubah, muat ulang dulu' } };
	}

	const [baru] = await db.select().from(task).where(eq(task.id, t.id)).limit(1);
	return { status: 200, body: baru };
}
