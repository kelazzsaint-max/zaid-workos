import { eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { project, task } from './db/schema.ts';
import { getTask } from './tasks.ts';
import { canRoleTransition, canTransition } from '../status.ts';

type AppUser = { id: number; role: string; clientId: number | null };

// Mengubah status task (A2 dan A3): periksa akses, alur, role, dan version, lalu tulis status, log, dan notifikasi dalam satu batch atomik.
export async function changeStatus(
	d1: D1Database,
	user: AppUser,
	id: number,
	toStatus: string,
	version: unknown
) {
	const db = getDb(d1);

	const t = await getTask(db, user, id);
	if (!t) return { status: 404, body: { message: 'Task not found' } };

	if (typeof version !== 'number') {
		return { status: 400, body: { message: 'version is required' } };
	}

	if (!canTransition(t.status, toStatus)) {
		return { status: 422, body: { message: 'Invalid status transition' } };
	}

	if (
		!canRoleTransition(user.role, t.status, toStatus) ||
		(user.role === 'Developer' && t.assigneeId !== user.id)
	) {
		return { status: 403, body: { message: 'Not allowed to make this transition' } };
	}

	if (version !== t.version) {
		return { status: 409, body: { message: 'Data has changed, please reload' } };
	}

	const sekarang = new Date().toISOString();

	const perintah = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				SELECT ?, 'change task status', 'Task', ?, ?, ?, ?, ?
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
				.bind(`Task ready for review: ${t.title}`, sekarang, p.clientId, t.id, version)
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
		return { status: 409, body: { message: 'Data has changed, please reload' } };
	}

	const [baru] = await db.select().from(task).where(eq(task.id, t.id)).limit(1);
	return { status: 200, body: baru };
}
