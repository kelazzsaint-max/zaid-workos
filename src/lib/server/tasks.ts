import { asc, eq, inArray } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import {
	activityLog,
	approval,
	client,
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
