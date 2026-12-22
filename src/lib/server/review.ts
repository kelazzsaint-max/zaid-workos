import { eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { task } from './db/schema.ts';
import { getTask } from './tasks.ts';

type AppUser = { id: number; role: string; clientId: number | null };

// Keputusan klien: approve atau minta revisi (alasan wajib untuk revisi). Menulis status, riwayat keputusan, log, dan notifikasi sekaligus.
export async function decide(
	d1: D1Database,
	user: AppUser,
	id: number,
	decision: 'Approved' | 'Revision',
	version: unknown,
	reason: string | null
) {
	const db = getDb(d1);

	const t = await getTask(db, user, id);
	if (!t) return { status: 404, body: { message: 'Task not found' } };

	if (user.role !== 'Client') {
		return { status: 403, body: { message: 'Only clients can make this decision' } };
	}

	if (typeof version !== 'number') {
		return { status: 400, body: { message: 'version is required' } };
	}

	if (t.status !== 'In Review') {
		return { status: 422, body: { message: 'Only tasks in review can be decided' } };
	}

	const reasonText = reason?.trim() ?? '';
	if (decision === 'Revision' && reasonText === '') {
		return { status: 422, body: { message: 'A revision reason is required' } };
	}

	if (version !== t.version) {
		return { status: 409, body: { message: 'Data has changed, please reload' } };
	}

	const now = new Date().toISOString();
	const action = decision === 'Approved' ? 'approve task' : 'request task revision';

	const statements = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				SELECT ?, ?, 'Task', ?, ?, ?, ?, ?
				WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
			)
			.bind(user.id, action, t.id, t.projectId, t.status, decision, now, t.id, version),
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
				decision === 'Revision' ? reasonText : null,
				now,
				t.id,
				version
			)
	];

	if (t.assigneeId !== null) {
		const message =
			decision === 'Approved'
				? `Task approved by client: ${t.title}`
				: `Client requested a revision: ${t.title}`;
		statements.push(
			d1
				.prepare(
					`INSERT INTO notification (user_id, message, is_read, created_at)
					SELECT ?, ?, 0, ?
					WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
				)
				.bind(t.assigneeId, message, now, t.id, version)
		);
	}

	statements.push(
		d1
			.prepare(
				`UPDATE task SET status = ?, version = version + 1
				WHERE id = ? AND version = ?
				RETURNING id`
			)
			.bind(decision, t.id, version)
	);

	const result = await d1.batch(statements);
	if (result[result.length - 1].results.length === 0) {
		return { status: 409, body: { message: 'Data has changed, please reload' } };
	}

	const [next] = await db.select().from(task).where(eq(task.id, t.id)).limit(1);
	return { status: 200, body: next };
}
