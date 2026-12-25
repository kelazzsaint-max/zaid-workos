import { and, asc, eq, inArray } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import {
	activityLog,
	approval,
	client,
	milestone,
	project,
	projectMember,
	task,
	user as tabelUser
} from './db/schema.ts';
import { hasAccess } from './access.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

// Daftar nomor proyek yang boleh dilihat pengguna, dipakai untuk menyaring task dan dashboard.
export async function allowedProjectIds(db: Db, user: AppUser): Promise<number[]> {
	if (user.role === 'Admin') {
		const all = await db.select({ id: project.id }).from(project);
		return all.map((p) => p.id);
	}

	if (user.role === 'Client') {
		if (user.clientId === null) return [];
		const owned = await db
			.select({ id: project.id })
			.from(project)
			.where(eq(project.clientId, user.clientId));
		return owned.map((p) => p.id);
	}

	const joined = await db
		.select({ id: projectMember.projectId })
		.from(projectMember)
		.where(eq(projectMember.userId, user.id));
	return joined.map((p) => p.id);
}

// Daftar task, hanya dari proyek yang boleh dilihat pengguna.
export async function listTasks(db: Db, user: AppUser) {
	const ids = await allowedProjectIds(db, user);
	if (ids.length === 0) return [];

	return db
		.select({
			id: task.id,
			projectId: task.projectId,
			milestoneId: task.milestoneId,
			title: task.title,
			description: task.description,
			status: task.status,
			priority: task.priority,
			assigneeId: task.assigneeId,
			assigneeName: tabelUser.name,
			dueDate: task.dueDate,
			version: task.version
		})
		.from(task)
		.leftJoin(tabelUser, eq(task.assigneeId, tabelUser.id))
		.where(inArray(task.projectId, ids))
		.orderBy(asc(task.id));
}

// Satu task, atau null kalau tidak ada atau bukan hak pengguna (endpoint menjawab 404 untuk keduanya).
export async function getTask(db: Db, user: AppUser, id: number) {
	const [t] = await db.select().from(task).where(eq(task.id, id)).limit(1);
	if (!t || !(await hasAccess(db, user, t.projectId))) return null;

	const [detail] = await db
		.select({
			id: task.id,
			projectId: task.projectId,
			projectName: project.name,
			clientId: project.clientId,
			clientName: client.name,
			milestoneId: task.milestoneId,
			title: task.title,
			description: task.description,
			status: task.status,
			priority: task.priority,
			assigneeId: task.assigneeId,
			assigneeName: tabelUser.name,
			dueDate: task.dueDate,
			version: task.version
		})
		.from(task)
		.innerJoin(project, eq(task.projectId, project.id))
		.innerJoin(client, eq(project.clientId, client.id))
		.leftJoin(tabelUser, eq(task.assigneeId, tabelUser.id))
		.where(eq(task.id, id))
		.limit(1);

	return detail ?? null;
}

// Log aktivitas satu proyek, berurutan dari yang paling lama.
export function projectLog(db: Db, projectId: number) {
	return db
		.select()
		.from(activityLog)
		.where(eq(activityLog.projectId, projectId))
		.orderBy(asc(activityLog.id));
}

// Membaca log proyek dengan pemeriksaan: bukan anggota dijawab 404, bukan Admin atau PM dijawab 403.
export async function readLog(db: Db, user: AppUser, projectId: number) {
	if (!(await hasAccess(db, user, projectId))) {
		return { status: 404, body: { message: 'Project not found' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Role is not allowed to view the audit log' } };
	}
	return { status: 200, body: await projectLog(db, projectId) };
}

type HumanActivityValue = Record<string, string | null>;
type TaskActivityRow = {
	id: number;
	actorName: string;
	action: string;
	before: HumanActivityValue | string | null;
	after: HumanActivityValue | string | null;
	createdAt: string;
};
type TaskActivityResult =
	| { status: 401; body: { message: string } }
	| { status: 404; body: { message: string } }
	| { status: 403; body: { message: string } }
	| { status: 200; body: TaskActivityRow[] };

function parseActivityValue(value: string | null): string | Record<string, unknown> | null {
	if (value === null) return null;
	try {
		return JSON.parse(value) as Record<string, unknown>;
	} catch {
		return value;
	}
}

// Membaca riwayat hanya untuk satu task dan mengubah ID assignee/milestone menjadi nama untuk UI.
export async function readTaskActivity(
	db: Db,
	user: AppUser | null,
	taskId: number
): Promise<TaskActivityResult> {
	if (!user) return { status: 401, body: { message: 'Not logged in' } };

	const taskDetail = await getTask(db, user, taskId);
	if (!taskDetail) return { status: 404, body: { message: 'Task not found' } };

	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Role is not allowed to view task activity' } };
	}

	const rows = await db
		.select({
			id: activityLog.id,
			actorName: tabelUser.name,
			action: activityLog.action,
			before: activityLog.before,
			after: activityLog.after,
			createdAt: activityLog.createdAt
		})
		.from(activityLog)
		.innerJoin(tabelUser, eq(activityLog.actorId, tabelUser.id))
		.where(and(eq(activityLog.entityType, 'Task'), eq(activityLog.entityId, taskId)))
		.orderBy(asc(activityLog.id));

	const users = await db.select({ id: tabelUser.id, name: tabelUser.name }).from(tabelUser);
	const milestones = await db
		.select({ id: milestone.id, title: milestone.title })
		.from(milestone)
		.where(eq(milestone.projectId, taskDetail.projectId));
	const userNames = new Map(users.map((item) => [item.id, item.name]));
	const milestoneNames = new Map(milestones.map((item) => [item.id, item.title]));

	function humanizeValue(
		value: string | Record<string, unknown> | null
	): HumanActivityValue | string | null {
		if (typeof value === 'string' || value === null) return value;

		const result: HumanActivityValue = {};
		for (const [key, raw] of Object.entries(value)) {
			if (raw === null) {
				result[key] =
					key === 'assigneeId' ? 'Unassigned' : key === 'milestoneId' ? 'No milestone' : null;
				continue;
			}

			if (key === 'assigneeId' && typeof raw === 'number') {
				result[key] = userNames.get(raw) ?? `Developer ${raw}`;
			} else if (key === 'milestoneId' && typeof raw === 'number') {
				result[key] = milestoneNames.get(raw) ?? `Milestone ${raw}`;
			} else if (typeof raw === 'string' || typeof raw === 'number') {
				result[key] = String(raw);
			} else {
				result[key] = JSON.stringify(raw);
			}
		}
		return result;
	}

	return {
		status: 200,
		body: rows.map((row) => ({
			id: row.id,
			actorName: row.actorName,
			action: row.action,
			before: humanizeValue(parseActivityValue(row.before)),
			after: humanizeValue(parseActivityValue(row.after)),
			createdAt: row.createdAt
		}))
	};
}

// Riwayat keputusan klien (approve atau revisi) untuk satu task, atau null kalau tidak berhak.
export async function decisionHistory(db: Db, user: AppUser, taskId: number) {
	const t = await getTask(db, user, taskId);
	if (!t) return null;

	return db
		.select({
			id: approval.id,
			taskId: approval.taskId,
			projectId: approval.projectId,
			clientUserId: approval.clientUserId,
			clientName: tabelUser.name,
			decision: approval.decision,
			reason: approval.reason,
			createdAt: approval.createdAt
		})
		.from(approval)
		.innerJoin(tabelUser, eq(approval.clientUserId, tabelUser.id))
		.where(eq(approval.taskId, taskId))
		.orderBy(asc(approval.id));
}
