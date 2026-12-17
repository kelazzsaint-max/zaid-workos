import { asc, eq, inArray } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { activityLog, approval, project, projectMember, task } from './db/schema.ts';
import { hasAccess } from './access.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

export async function allowedProjectIds(db: Db, user: AppUser): Promise<number[]> {
	if (user.role === 'Admin') {
		const semua = await db.select({ id: project.id }).from(project);
		return semua.map((p) => p.id);
	}

	if (user.role === 'Client') {
		if (user.clientId === null) return [];
		const milik = await db
			.select({ id: project.id })
			.from(project)
			.where(eq(project.clientId, user.clientId));
		return milik.map((p) => p.id);
	}

	const ikut = await db
		.select({ id: projectMember.projectId })
		.from(projectMember)
		.where(eq(projectMember.userId, user.id));
	return ikut.map((p) => p.id);
}

export async function listTasks(db: Db, user: AppUser) {
	const ids = await allowedProjectIds(db, user);
	if (ids.length === 0) return [];

	return db.select().from(task).where(inArray(task.projectId, ids)).orderBy(asc(task.id));
}

export async function getTask(db: Db, user: AppUser, id: number) {
	const [t] = await db.select().from(task).where(eq(task.id, id)).limit(1);
	if (!t || !(await hasAccess(db, user, t.projectId))) return null;

	return t;
}

export function projectLog(db: Db, projectId: number) {
	return db
		.select()
		.from(activityLog)
		.where(eq(activityLog.projectId, projectId))
		.orderBy(asc(activityLog.id));
}

export async function readLog(db: Db, user: AppUser, projectId: number) {
	if (!(await hasAccess(db, user, projectId))) {
		return { status: 404, body: { message: 'Project not found' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Role is not allowed to view the audit log' } };
	}
	return { status: 200, body: await projectLog(db, projectId) };
}

export async function decisionHistory(db: Db, user: AppUser, taskId: number) {
	const t = await getTask(db, user, taskId);
	if (!t) return null;

	return db.select().from(approval).where(eq(approval.taskId, taskId)).orderBy(asc(approval.id));
}
