import { eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { task } from './db/schema.ts';
import { ambilTugas } from './tasks.ts';

type Pengguna = { id: number; role: string; clientId: number | null };

export async function putuskan(
	d1: D1Database,
	user: Pengguna,
	id: number,
	decision: 'Approved' | 'Revision',
	version: unknown,
	reason: string | null
) {
	const db = getDb(d1);

	const t = await ambilTugas(db, user, id);
	if (!t) return { status: 404, body: { pesan: 'Task tidak ditemukan' } };

	if (user.role !== 'Client') {
		return { status: 403, body: { pesan: 'Hanya Client yang boleh memutuskan' } };
	}

	if (typeof version !== 'number') {
		return { status: 400, body: { pesan: 'version wajib diisi' } };
	}

	if (t.status !== 'In Review') {
		return { status: 422, body: { pesan: 'Hanya task In Review yang bisa diputuskan' } };
	}

	const alasan = reason?.trim() ?? '';
	if (decision === 'Revision' && alasan === '') {
		return { status: 422, body: { pesan: 'Alasan revisi wajib diisi' } };
	}

	if (version !== t.version) {
		return { status: 409, body: { pesan: 'Data sudah berubah, muat ulang dulu' } };
	}

	const sekarang = new Date().toISOString();
	const aksi = decision === 'Approved' ? 'approve task' : 'minta revisi task';

	const perintah = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				SELECT ?, ?, 'Task', ?, ?, ?, ?, ?
				WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
			)
			.bind(user.id, aksi, t.id, t.projectId, t.status, decision, sekarang, t.id, version),
		d1
			.prepare(
				`INSERT INTO approval
					(task_id, project_id, client_user_id, decision, reason, created_at)
				SELECT ?, ?, ?, ?, ?, ?
				WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
			)
			.bind(
				t.id,
				t.projectId,
				user.id,
				decision,
				decision === 'Revision' ? alasan : null,
				sekarang,
				t.id,
				version
			)
	];

	if (t.assigneeId !== null) {
		const pesan =
			decision === 'Approved'
				? `Task disetujui klien: ${t.title}`
				: `Klien meminta revisi: ${t.title}`;
		perintah.push(
			d1
				.prepare(
					`INSERT INTO notification (user_id, message, is_read, created_at)
					SELECT ?, ?, 0, ?
					WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
				)
				.bind(t.assigneeId, pesan, sekarang, t.id, version)
		);
	}

	perintah.push(
		d1
			.prepare(
				`UPDATE task SET status = ?, version = version + 1
				WHERE id = ? AND version = ?
				RETURNING id`
			)
			.bind(decision, t.id, version)
	);

	const hasil = await d1.batch(perintah);
	if (hasil[hasil.length - 1].results.length === 0) {
		return { status: 409, body: { pesan: 'Data sudah berubah, muat ulang dulu' } };
	}

	const [baru] = await db.select().from(task).where(eq(task.id, t.id)).limit(1);
	return { status: 200, body: baru };
}
