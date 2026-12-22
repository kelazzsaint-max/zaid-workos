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
import { decide } from './review.ts';
import { changeStatus } from './change-status.ts';

const db = getDb(env.DB);

const dev = { id: 3, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };

async function notificationsFor(userId: number) {
	return db.select().from(notification).where(eq(notification.userId, userId));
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
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 },
		{ id: 8, name: 'C1b', email: 'c1b@x.com', passwordHash: 'x', role: 'Client', clientId: 1 }
	]);
	await db
		.insert(project)
		.values({ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values([
		{ id: 1, projectId: 1, title: 'Task 1', status: 'In Progress', assigneeId: 3 },
		{ id: 2, projectId: 1, title: 'Task 2', status: 'In Review', assigneeId: 3 },
		{ id: 3, projectId: 1, title: 'Task 3', status: 'In Review', assigneeId: null },
		{ id: 4, projectId: 1, title: 'Task 4', status: 'To Do', assigneeId: 3 }
	]);
});

describe('notifikasi otomatis saat review (database)', () => {
	it('task masuk In Review: semua Client milik klien proyek diberi tahu, klien lain tidak', async () => {
		const result = await changeStatus(env.DB, dev, 1, 'In Review', 1);

		expect(result.status).toBe(200);
		expect((await notificationsFor(4)).map((n) => n.message)).toEqual([
			'Task ready for review: Task 1'
		]);
		expect((await notificationsFor(8)).length).toBe(1);
		expect((await notificationsFor(5)).length).toBe(0);
	});

	it('perpindahan lain (bukan ke In Review) tidak mengirim notifikasi', async () => {
		const result = await changeStatus(env.DB, dev, 4, 'In Progress', 1);

		expect(result.status).toBe(200);
		expect((await db.select().from(notification)).length).toBe(0);
	});

	it('klien approve: assignee diberi tahu', async () => {
		const result = await decide(env.DB, client1, 2, 'Approved', 1, null);

		expect(result.status).toBe(200);
		expect((await notificationsFor(3)).map((n) => n.message)).toEqual([
			'Task approved by client: Task 2'
		]);
	});

	it('klien minta revisi: assignee diberi tahu', async () => {
		const result = await decide(env.DB, client1, 2, 'Revision', 1, 'Fix the colors');

		expect(result.status).toBe(200);
		expect((await notificationsFor(3)).map((n) => n.message)).toEqual([
			'Client requested a revision: Task 2'
		]);
	});

	it('task tanpa assignee: keputusan tetap berhasil tanpa notifikasi', async () => {
		const result = await decide(env.DB, client1, 3, 'Approved', 1, null);

		expect(result.status).toBe(200);
		expect((await db.select().from(notification)).length).toBe(0);
	});

	it('permintaan yang ditolak karena version usang tidak mengirim notifikasi', async () => {
		const result = await changeStatus(env.DB, dev, 1, 'In Review', 9);

		expect(result.status).toBe(409);
		expect((await db.select().from(notification)).length).toBe(0);
	});
});
