import { asc, eq, inArray } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { activityLog, approval, project, projectMember, task } from './db/schema.ts';
import { punyaAkses } from './akses-db.ts';

type Db = ReturnType<typeof getDb>;
type Pengguna = { id: number; role: string; clientId: number | null };

export async function idProyekBerhak(db: Db, user: Pengguna): Promise<number[]> {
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

export async function daftarTugas(db: Db, user: Pengguna) {
	const ids = await idProyekBerhak(db, user);
	if (ids.length === 0) return [];

	return db.select().from(task).where(inArray(task.projectId, ids)).orderBy(asc(task.id));
}

export async function ambilTugas(db: Db, user: Pengguna, id: number) {
	const [t] = await db.select().from(task).where(eq(task.id, id)).limit(1);
	if (!t || !(await punyaAkses(db, user, t.projectId))) return null;

	return t;
}

export function logProyek(db: Db, projectId: number) {
	return db
		.select()
		.from(activityLog)
		.where(eq(activityLog.projectId, projectId))
		.orderBy(asc(activityLog.id));
}

export async function bacaLog(db: Db, user: Pengguna, projectId: number) {
	if (!(await punyaAkses(db, user, projectId))) {
		return { status: 404, body: { pesan: 'Proyek tidak ditemukan' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { pesan: 'Role tidak boleh melihat audit log' } };
	}
	return { status: 200, body: await logProyek(db, projectId) };
}

export async function riwayatKeputusan(db: Db, user: Pengguna, taskId: number) {
	const t = await ambilTugas(db, user, taskId);
	if (!t) return null;

	return db.select().from(approval).where(eq(approval.taskId, taskId)).orderBy(asc(approval.id));
}
