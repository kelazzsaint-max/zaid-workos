import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import {
	activityLog,
	client,
	notification,
	project,
	projectMember,
	task,
	user
} from './db/schema.ts';
import { projectLog } from './tasks.ts';
import { updateTask } from './update-task.ts';

const db = getDb(env.DB);

const pm = { id: 2, role: 'PM', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const client2 = { id: 5, role: 'Client', clientId: 2 };

async function fetchTask(id: number) {
	const [t] = await db.select().from(task).where(eq(task.id, id));
	return t;
}

beforeEach(async () => {
	await db.delete(notification);
	await db.delete(activityLog);
	await db.delete(task);
	await db.delete(projectMember);
	await db.delete(project);
	await db.delete(user);
	await db.delete(client);

	await db.insert(client).values([
		{ id: 1, name: 'Client One' },
		{ id: 2, name: 'Client Two' }
	]);
	await db.insert(user).values([
		{ id: 2, name: 'PM', email: 'p@x.com', passwordHash: 'x', role: 'PM' },
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 },
		{ id: 6, name: 'Second Dev', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 8, name: 'Outside Dev', email: 'd3@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db
		.insert(project)
		.values({ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 6, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values([
		{ id: 1, projectId: 1, title: 'Task 1', status: 'To Do', assigneeId: 3 },
		{ id: 2, projectId: 1, title: 'Task 2', status: 'Approved', assigneeId: 3 }
	]);
});

describe('ubah task (database)', () => {
	it('PM mengganti assignee dan deadline: tersimpan, versi naik, log dan notifikasi tercatat', async () => {
		const result = await updateTask(env.DB, pm, 1, {
			version: 1,
			assigneeId: 6,
			dueDate: '2026-12-25'
		});
		const t = await fetchTask(1);
		const log = await projectLog(db, 1);
		const notif = await db.select().from(notification).where(eq(notification.userId, 6));

		expect(result.status).toBe(200);
		expect(t.assigneeId).toBe(6);
		expect(t.dueDate).toBe('2026-12-25');
		expect(t.version).toBe(2);
		expect(log.length).toBe(1);
		expect(JSON.parse(log[0].before ?? '{}')).toEqual({ assigneeId: 3, dueDate: null });
		expect(JSON.parse(log[0].after ?? '{}')).toEqual({ assigneeId: 6, dueDate: '2026-12-25' });
		expect(notif.length).toBe(1);
	});

	it('mengubah prioritas saja tidak membuat notifikasi', async () => {
		const result = await updateTask(env.DB, pm, 1, { version: 1, priority: 'High' });

		expect(result.status).toBe(200);
		expect((await db.select().from(notification)).length).toBe(0);
	});

	it('Developer tidak boleh mengubah task (403)', async () => {
		const result = await updateTask(env.DB, dev, 1, { version: 1, priority: 'High' });

		expect(result.status).toBe(403);
		expect((await fetchTask(1)).priority).toBe('Medium');
	});

	it('Client dari klien lain mendapat 404', async () => {
		expect((await updateTask(env.DB, client2, 1, { version: 1, priority: 'High' })).status).toBe(
			404
		);
	});

	it('version usang ditolak 409 dan data tidak berubah', async () => {
		const result = await updateTask(env.DB, pm, 1, { version: 9, priority: 'High' });

		expect(result.status).toBe(409);
		expect((await fetchTask(1)).priority).toBe('Medium');
		expect((await projectLog(db, 1)).length).toBe(0);
	});

	it('dua perubahan bersamaan dengan version sama: hanya satu yang berhasil', async () => {
		const result = await Promise.all([
			updateTask(env.DB, pm, 1, { version: 1, priority: 'High' }),
			updateTask(env.DB, pm, 1, { version: 1, priority: 'Low' })
		]);

		expect(result.filter((h) => h.status === 200).length).toBe(1);
		expect((await fetchTask(1)).version).toBe(2);
		expect((await projectLog(db, 1)).length).toBe(1);
	});

	it('task yang sudah Approved tidak bisa diubah (422)', async () => {
		expect((await updateTask(env.DB, pm, 2, { version: 1, priority: 'High' })).status).toBe(422);
	});

	it('assignee yang bukan anggota proyek ditolak 422', async () => {
		expect((await updateTask(env.DB, pm, 1, { version: 1, assigneeId: 8 })).status).toBe(422);
	});

	it('permintaan tanpa perubahan nyata ditolak 400', async () => {
		expect((await updateTask(env.DB, pm, 1, { version: 1, priority: 'Medium' })).status).toBe(400);
	});

	it('format dueDate yang salah ditolak 400', async () => {
		expect((await updateTask(env.DB, pm, 1, { version: 1, dueDate: '25-12-2026' })).status).toBe(
			400
		);
	});

	it('version yang tidak diisi ditolak 400', async () => {
		expect((await updateTask(env.DB, pm, 1, { priority: 'High' })).status).toBe(400);
	});
});
