import { and, eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { milestone, projectMember, task, user as tabelUser } from './db/schema.ts';
import { hasAccess } from './access.ts';
import { isValidDate } from './projects.ts';

type AppUser = { id: number; role: string; clientId: number | null };
type TaskInput = {
	title?: unknown;
	description?: unknown;
	priority?: unknown;
	dueDate?: unknown;
	assigneeId?: unknown;
	milestoneId?: unknown;
};

const PRIORITIES = ['Low', 'Medium', 'High'] as const;
type Priority = (typeof PRIORITIES)[number];

// Membuat task baru di proyek, lengkap dengan validasi isi, log, dan notifikasi ke assignee.
export async function createTask(
	d1: D1Database,
	user: AppUser,
	projectId: number,
	input: TaskInput
) {
	const db = getDb(d1);

	if (!(await hasAccess(db, user, projectId))) {
		return { status: 404, body: { message: 'Project not found' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can create tasks' } };
	}

	const title = typeof input.title === 'string' ? input.title.trim() : '';
	if (title === '') return { status: 400, body: { message: 'title is required' } };

	const description = typeof input.description === 'string' ? input.description : null;

	let priority: Priority = 'Medium';
	if (input.priority !== undefined) {
		if (!PRIORITIES.includes(input.priority as Priority)) {
			return { status: 400, body: { message: 'priority must be one of the allowed values' } };
		}
		priority = input.priority as Priority;
	}

	let dueDate: string | null = null;
	if (input.dueDate !== undefined && input.dueDate !== null) {
		if (typeof input.dueDate !== 'string' || !isValidDate(input.dueDate)) {
			return { status: 400, body: { message: 'dueDate must use the format YYYY-MM-DD' } };
		}
		dueDate = input.dueDate;
	}

	let assigneeId: number | null = null;
	if (input.assigneeId !== undefined && input.assigneeId !== null) {
		if (typeof input.assigneeId !== 'number') {
			return { status: 400, body: { message: 'assigneeId must be a number' } };
		}
		const [candidate] = await db
			.select({ id: tabelUser.id, role: tabelUser.role })
			.from(projectMember)
			.innerJoin(tabelUser, eq(projectMember.userId, tabelUser.id))
			.where(
				and(eq(projectMember.projectId, projectId), eq(projectMember.userId, input.assigneeId))
			)
			.limit(1);
		if (!candidate || candidate.role !== 'Developer') {
			return {
				status: 422,
				body: { message: 'Assignee must be a Developer who is a member of the project' }
			};
		}
		assigneeId = candidate.id;
	}

	let milestoneId: number | null = null;
	if (input.milestoneId !== undefined && input.milestoneId !== null) {
		if (typeof input.milestoneId !== 'number') {
			return { status: 400, body: { message: 'milestoneId must be a number' } };
		}
		const [m] = await db
			.select()
			.from(milestone)
			.where(and(eq(milestone.id, input.milestoneId), eq(milestone.projectId, projectId)))
			.limit(1);
		if (!m) return { status: 422, body: { message: 'Milestone not found in this project' } };
		milestoneId = m.id;
	}

	const [next] = await db
		.insert(task)
		.values({
			projectId,
			milestoneId,
			title: title,
			description: description,
			priority: priority,
			assigneeId,
			dueDate
		})
		.returning();
	const now = new Date().toISOString();

	const statements = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				VALUES (?, 'create task', 'Task', ?, ?, NULL, ?, ?)`
			)
			.bind(user.id, next.id, projectId, title, now)
	];
	if (assigneeId !== null) {
		statements.push(
			d1
				.prepare(
					'INSERT INTO notification (user_id, message, is_read, created_at) VALUES (?, ?, 0, ?)'
				)
				.bind(assigneeId, `You have a new task: ${title}`, now)
		);
	}

	try {
		await d1.batch(statements);
	} catch {
		await db.delete(task).where(eq(task.id, next.id));
		return { status: 500, body: { message: 'Failed to create task' } };
	}

	return { status: 201, body: next };
}
