import { and, eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { milestone, projectMember, task, user as tabelUser } from './db/schema.ts';
import { isValidDate } from './projects.ts';
import { getTask } from './tasks.ts';

type AppUser = { id: number; role: string; clientId: number | null };
type FieldValue = string | number | null;

// Pemetaan nama kolom di JSON ke nama kolom database; hanya nama dari daftar ini yang masuk ke perintah SQL.
const COLUMNS = {
	title: 'title',
	description: 'description',
	priority: 'priority',
	dueDate: 'due_date',
	assigneeId: 'assignee_id',
	milestoneId: 'milestone_id'
} as const;
type FieldKey = keyof typeof COLUMNS;

const PRIORITIES = ['Low', 'Medium', 'High'];

// Mengubah isi task (judul, deskripsi, prioritas, tenggat, assignee, milestone) dengan penjagaan version; status tidak bisa diubah lewat sini.
export async function updateTask(
	d1: D1Database,
	user: AppUser,
	id: number,
	input: Record<string, unknown>
) {
	const db = getDb(d1);

	const t = await getTask(db, user, id);
	if (!t) return { status: 404, body: { message: 'Task not found' } };

	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can update tasks' } };
	}

	const version = input.version;
	if (typeof version !== 'number') {
		return { status: 400, body: { message: 'version is required' } };
	}

	if (t.status === 'Approved') {
		return { status: 422, body: { message: 'Approved tasks cannot be changed' } };
	}

	const baru: Partial<Record<FieldKey, FieldValue>> = {};

	if (input.title !== undefined) {
		const v = input.title;
		if (typeof v !== 'string' || v.trim() === '') {
			return { status: 400, body: { message: 'title must not be empty' } };
		}
		baru.title = v.trim();
	}

	if (input.description !== undefined) {
		const v = input.description;
		if (v !== null && typeof v !== 'string') {
			return { status: 400, body: { message: 'description must be text or null' } };
		}
		baru.description = v;
	}

	if (input.priority !== undefined) {
		const v = input.priority;
		if (typeof v !== 'string' || !PRIORITIES.includes(v)) {
			return { status: 400, body: { message: 'priority must be one of the allowed values' } };
		}
		baru.priority = v;
	}

	if (input.dueDate !== undefined) {
		const v = input.dueDate;
		if (v !== null && (typeof v !== 'string' || !isValidDate(v))) {
			return { status: 400, body: { message: 'dueDate must be YYYY-MM-DD or null' } };
		}
		baru.dueDate = v;
	}

	if (input.assigneeId !== undefined) {
		const v = input.assigneeId;
		if (v !== null && typeof v !== 'number') {
			return { status: 400, body: { message: 'assigneeId must be a number or null' } };
		}
		if (v !== null) {
			const [calon] = await db
				.select({ id: tabelUser.id, role: tabelUser.role })
				.from(projectMember)
				.innerJoin(tabelUser, eq(projectMember.userId, tabelUser.id))
				.where(and(eq(projectMember.projectId, t.projectId), eq(projectMember.userId, v)))
				.limit(1);
			if (!calon || calon.role !== 'Developer') {
				return {
					status: 422,
					body: { message: 'Assignee must be a Developer who is a member of the project' }
				};
			}
		}
		baru.assigneeId = v;
	}

	if (input.milestoneId !== undefined) {
		const v = input.milestoneId;
		if (v !== null && typeof v !== 'number') {
			return { status: 400, body: { message: 'milestoneId must be a number or null' } };
		}
		if (v !== null) {
			const [m] = await db
				.select()
				.from(milestone)
				.where(and(eq(milestone.id, v), eq(milestone.projectId, t.projectId)))
				.limit(1);
			if (!m) return { status: 422, body: { message: 'Milestone not found in this project' } };
		}
		baru.milestoneId = v;
	}

	const lama: Record<FieldKey, FieldValue> = {
		title: t.title,
		description: t.description,
		priority: t.priority,
		dueDate: t.dueDate,
		assigneeId: t.assigneeId,
		milestoneId: t.milestoneId
	};
	const berubah = (Object.keys(baru) as FieldKey[]).filter((k) => baru[k] !== lama[k]);
	if (berubah.length === 0) {
		return { status: 400, body: { message: 'No changes requested' } };
	}

	if (version !== t.version) {
		return { status: 409, body: { message: 'Data has changed, please reload' } };
	}

	const sebelum: Record<string, FieldValue> = {};
	const sesudah: Record<string, FieldValue> = {};
	for (const k of berubah) {
		sebelum[k] = lama[k];
		sesudah[k] = baru[k] ?? null;
	}

	const sekarang = new Date().toISOString();
	const judulBaru = typeof baru.title === 'string' ? baru.title : t.title;

	const perintah = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				SELECT ?, 'update task', 'Task', ?, ?, ?, ?, ?
				WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
			)
			.bind(
				user.id,
				t.id,
				t.projectId,
				JSON.stringify(sebelum),
				JSON.stringify(sesudah),
				sekarang,
				t.id,
				version
			)
	];

	if (berubah.includes('assigneeId') && typeof baru.assigneeId === 'number') {
		perintah.push(
			d1
				.prepare(
					`INSERT INTO notification (user_id, message, is_read, created_at)
					SELECT ?, ?, 0, ?
					WHERE EXISTS (SELECT 1 FROM task WHERE id = ? AND version = ?)`
				)
				.bind(baru.assigneeId, `You were assigned to task: ${judulBaru}`, sekarang, t.id, version)
		);
	}

	const set = berubah.map((k) => `${COLUMNS[k]} = ?`).join(', ');
	const nilai = berubah.map((k) => baru[k] ?? null);
	perintah.push(
		d1
			.prepare(
				`UPDATE task SET ${set}, version = version + 1
				WHERE id = ? AND version = ?
				RETURNING id`
			)
			.bind(...nilai, t.id, version)
	);

	const hasil = await d1.batch(perintah);
	if (hasil[hasil.length - 1].results.length === 0) {
		return { status: 409, body: { message: 'Data has changed, please reload' } };
	}

	const [tersimpan] = await db.select().from(task).where(eq(task.id, t.id)).limit(1);
	return { status: 200, body: tersimpan };
}
