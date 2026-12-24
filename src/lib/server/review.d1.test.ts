import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import {
	activityLog,
	approval,
	client,
	notification,
	project,
	projectMember,
	task,
	user
} from './db/schema.ts';
import { projectLog } from './tasks.ts';
import { decide } from './review.ts';

const db = getDb(env.DB);

const dev = { id: 3, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

async function fetchTask(id: number) {
	const [t] = await db.select().from(task).where(eq(task.id, id));
	return t;
}

async function decisionsOf(taskId: number) {
	return db.select().from(approval).where(eq(approval.taskId, taskId));
}

beforeEach(async () => {
	await db.delete(notification);
	await db.delete(approval);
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
		{ id: 4, name: 'C1', email: 'c1@x.com', passwordHash: 'x', role: 'Client', clientId: 1 },
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 }
	]);
	await db
		.insert(project)
		.values({ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values([
		{ id: 1, projectId: 1, title: 'Task 1', status: 'To Do', assigneeId: 3 },
		{ id: 2, projectId: 1, title: 'Task 2', status: 'In Review', assigneeId: 3 }
	]);
});

describe('review klien (database)', () => {
	it('Client pemilik bisa approve: status, versi, keputusan, dan log tercatat', async () => {
		const result = await decide(env.DB, client1, 2, 'Approved', 1, null);
		const t = await fetchTask(2);
		const history = await decisionsOf(2);
		const log = await projectLog(db, 1);

		expect(result.status).toBe(200);
		expect(t.status).toBe('Approved');
		expect(t.version).toBe(2);
		expect(history.length).toBe(1);
		expect(history[0].decision).toBe('Approved');
		expect(history[0].clientUserId).toBe(4);
		expect(log.length).toBe(1);
		expect(log[0].after).toBe('Approved');
	});

	it('minta revisi dengan alasan: alasan tersimpan di riwayat', async () => {
		const result = await decide(env.DB, client1, 2, 'Revision', 1, 'Logo color does not match');
		const history = await decisionsOf(2);

		expect(result.status).toBe(200);
		expect((await fetchTask(2)).status).toBe('Revision');
		expect(history[0].reason).toBe('Logo color does not match');
	});

	it('minta revisi tanpa alasan ditolak 422 dan tidak mengubah apa pun', async () => {
		const result = await decide(env.DB, client1, 2, 'Revision', 1, '   ');

		expect(result.status).toBe(422);
		expect((await fetchTask(2)).status).toBe('In Review');
		expect((await decisionsOf(2)).length).toBe(0);
	});

	it('Developer tidak boleh memutuskan (403)', async () => {
		expect((await decide(env.DB, dev, 2, 'Approved', 1, null)).status).toBe(403);
	});

	it('Client dari klien lain mendapat 404', async () => {
		expect((await decide(env.DB, client2, 2, 'Approved', 1, null)).status).toBe(404);
	});

	it('task yang bukan In Review ditolak 422', async () => {
		expect((await decide(env.DB, client1, 1, 'Approved', 1, null)).status).toBe(422);
	});

	it('version usang ditolak 409 dan tidak menambah keputusan', async () => {
		const result = await decide(env.DB, client1, 2, 'Approved', 99, null);

		expect(result.status).toBe(409);
		expect((await decisionsOf(2)).length).toBe(0);
	});

	it('keputusan dengan version basi menghasilkan 409 meskipun status terbaru sudah Approved', async () => {
		await db.update(task).set({ status: 'Approved', version: 2 }).where(eq(task.id, 2));

		const result = await decide(env.DB, client1, 2, 'Revision', 1, 'Needs improvement');

		expect(result.status).toBe(409);
		expect(result.body).toEqual({ message: 'Data has changed, please reload' });
		expect((await fetchTask(2)).status).toBe('Approved');
		expect((await decisionsOf(2)).length).toBe(0);
	});

	it('dua keputusan bersamaan dengan version sama: hanya satu yang berhasil', async () => {
		const result = await Promise.all([
			decide(env.DB, client1, 2, 'Approved', 1, null),
			decide(env.DB, client1, 2, 'Revision', 1, 'Needs improvement')
		]);

		expect(result.filter((h) => h.status === 200).length).toBe(1);
		expect((await decisionsOf(2)).length).toBe(1);
		expect((await projectLog(db, 1)).length).toBe(1);
	});
});
