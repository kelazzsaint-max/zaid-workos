import { asc, eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { milestone, task } from './db/schema.ts';
import { hasAccess } from './access.ts';
import { isValidDate } from './projects.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

// Daftar milestone proyek beserta progres: jumlah task dan jumlah yang sudah Approved.
export async function listMilestones(db: Db, user: AppUser, projectId: number) {
	if (!(await hasAccess(db, user, projectId))) return null;

	const daftar = await db
		.select()
		.from(milestone)
		.where(eq(milestone.projectId, projectId))
		.orderBy(asc(milestone.id));
	const tugas = await db
		.select({ milestoneId: task.milestoneId, status: task.status })
		.from(task)
		.where(eq(task.projectId, projectId));

	return daftar.map((m) => {
		const milik = tugas.filter((t) => t.milestoneId === m.id);
		return {
			...m,
			taskCount: milik.length,
			approvedCount: milik.filter((t) => t.status === 'Approved').length
		};
	});
}

// Membuat milestone di proyek (Admin atau PM anggota proyek) dan mencatatnya di log.
export async function createMilestone(
	d1: D1Database,
	user: AppUser,
	projectId: number,
	input: { title?: unknown; dueDate?: unknown }
) {
	const db = getDb(d1);

	if (!(await hasAccess(db, user, projectId))) {
		return { status: 404, body: { message: 'Project not found' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can create milestones' } };
	}

	const judul = typeof input.title === 'string' ? input.title.trim() : '';
	if (judul === '') return { status: 400, body: { message: 'title is required' } };

	let dueDate: string | null = null;
	if (input.dueDate !== undefined && input.dueDate !== null) {
		if (typeof input.dueDate !== 'string' || !isValidDate(input.dueDate)) {
			return { status: 400, body: { message: 'dueDate must use the format YYYY-MM-DD' } };
		}
		dueDate = input.dueDate;
	}

	const [baru] = await db
		.insert(milestone)
		.values({ projectId, title: judul, dueDate })
		.returning();

	try {
		await d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				VALUES (?, 'create milestone', 'Milestone', ?, ?, NULL, ?, ?)`
			)
			.bind(user.id, baru.id, projectId, judul, new Date().toISOString())
			.run();
	} catch {
		await db.delete(milestone).where(eq(milestone.id, baru.id));
		return { status: 500, body: { message: 'Failed to create milestone' } };
	}

	return { status: 201, body: baru };
}
