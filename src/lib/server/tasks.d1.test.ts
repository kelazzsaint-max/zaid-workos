import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { activityLog, approval, client, project, projectMember, task, user } from './db/schema.ts';
import {
	getTask,
	readLog,
	readTaskActivity,
	listTasks,
	projectLog,
	decisionHistory
} from './tasks.ts';

const db = getDb(env.DB);

const admin = { id: 1, role: 'Admin', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const otherDev = { id: 6, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };
const pm = { id: 2, role: 'PM', clientId: null };

beforeEach(async () => {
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
		{ id: 1, name: 'Admin', email: 'a@x.com', passwordHash: 'x', role: 'Admin' },
		{ id: 2, name: 'PM', email: 'p@x.com', passwordHash: 'x', role: 'PM' },
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 4, name: 'C1', email: 'c1@x.com', passwordHash: 'x', role: 'Client', clientId: 1 },
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 },
		{ id: 6, name: 'Other Dev', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db.insert(project).values([
		{ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 },
		{ id: 2, name: 'Project 2', clientId: 2, deadline: '2026-12-31', createdBy: 2 }
	]);
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values([
		{ id: 1, projectId: 1, title: 'Task 1' },
		{ id: 2, projectId: 1, title: 'Task 2' },
		{ id: 3, projectId: 2, title: 'Task 3' }
	]);
	await db.insert(activityLog).values([
		{
			id: 1,
			actorId: 3,
			action: 'change task status',
			entityType: 'Task',
			entityId: 1,
			projectId: 1,
			before: 'To Do',
			after: 'In Progress',
			createdAt: '2026-12-02T00:00:00.000Z'
		},
		{
			id: 2,
			actorId: 3,
			action: 'change task status',
			entityType: 'Task',
			entityId: 2,
			projectId: 1,
			before: 'To Do',
			after: 'In Progress',
			createdAt: '2026-12-03T00:00:00.000Z'
		},
		{
			id: 3,
			actorId: 5,
			action: 'change task status',
			entityType: 'Task',
			entityId: 3,
			projectId: 2,
			before: 'To Do',
			after: 'In Progress',
			createdAt: '2026-12-04T00:00:00.000Z'
		}
	]);
});

describe('daftar dan detail task (database, tantangan A1)', () => {
	it('task membawa nama assignee tanpa membuka data proyek lain', async () => {
		await db.update(task).set({ assigneeId: 3 }).where(eq(task.id, 1));

		const adminTasks = await listTasks(db, admin);
		const devTasks = await listTasks(db, dev);
		const clientTasks = await listTasks(db, client1);

		expect(adminTasks.find((item) => item.id === 1)?.assigneeName).toBe('Dev');
		expect(devTasks.find((item) => item.id === 1)?.assigneeName).toBe('Dev');
		expect(clientTasks.find((item) => item.id === 1)?.assigneeName).toBe('Dev');
		expect(clientTasks.every((item) => item.projectId !== 2)).toBe(true);
	});

	it('Admin melihat semua task', async () => {
		expect((await listTasks(db, admin)).length).toBe(3);
	});

	it('Client1 hanya melihat task proyek klien-nya', async () => {
		const result = await listTasks(db, client1);

		expect(result.length).toBe(2);
		expect(result.every((t) => t.projectId === 1)).toBe(true);
	});

	it('Client2 hanya melihat task proyek klien-nya', async () => {
		const result = await listTasks(db, client2);

		expect(result.length).toBe(1);
		expect(result[0].projectId).toBe(2);
	});

	it('Developer anggota hanya melihat task proyek yang diikuti', async () => {
		const result = await listTasks(db, dev);

		expect(result.length).toBe(2);
		expect(result.every((t) => t.projectId === 1)).toBe(true);
	});

	it('Developer yang bukan anggota proyek apa pun melihat daftar kosong', async () => {
		expect(await listTasks(db, otherDev)).toEqual([]);
	});

	it('Client pemilik bisa membuka detail task miliknya', async () => {
		const result = await getTask(db, client1, 1);

		expect(result?.title).toBe('Task 1');
	});

	it('Client dari klien lain tidak bisa membuka task (hasil null)', async () => {
		expect(await getTask(db, client2, 1)).toBeNull();
	});

	it('task yang tidak ada menghasilkan null', async () => {
		expect(await getTask(db, admin, 99)).toBeNull();
	});

	it('detail task membawa nama proyek, klien, dan assignee tanpa membuka task lain', async () => {
		await db.update(task).set({ assigneeId: 3 }).where(eq(task.id, 1));

		const own = await getTask(db, client1, 1);
		const other = await getTask(db, client2, 1);

		expect(own?.projectName).toBe('Project 1');
		expect(own?.clientName).toBe('Client One');
		expect(own?.assigneeName).toBe('Dev');
		expect(other).toBeNull();
	});
});

describe('riwayat perubahan task (database)', () => {
	it('tanpa sesi mendapat 401', async () => {
		expect((await readTaskActivity(db, null, 1)).status).toBe(401);
	});

	it('Developer dan Client ditolak 403', async () => {
		expect((await readTaskActivity(db, dev, 1)).status).toBe(403);
		expect((await readTaskActivity(db, client1, 1)).status).toBe(403);
	});

	it('task tidak boleh diakses atau tidak ada mendapat 404', async () => {
		expect((await readTaskActivity(db, admin, 99)).status).toBe(404);
		expect((await readTaskActivity(db, client2, 1)).status).toBe(404);
	});

	it('Admin mendapat 200 hanya untuk riwayat task yang diminta', async () => {
		const result = await readTaskActivity(db, admin, 1);

		expect(result.status).toBe(200);
		if (result.status !== 200) throw new Error('Activity result should be 200');
		expect(result.body).toHaveLength(1);
		expect(result.body[0]).toMatchObject({
			id: 1,
			actorName: 'Dev',
			action: 'change task status',
			before: 'To Do',
			after: 'In Progress'
		});
		expect(result.body.some((item) => item.id === 2)).toBe(false);
		expect(result.body.some((item) => item.id === 3)).toBe(false);
	});

	it('riwayat update assignee memuat nama pengganti, bukan angka ID', async () => {
		await db.insert(activityLog).values({
			id: 4,
			actorId: 2,
			action: 'update task',
			entityType: 'Task',
			entityId: 1,
			projectId: 1,
			before: JSON.stringify({ assigneeId: 3 }),
			after: JSON.stringify({ assigneeId: 6 }),
			createdAt: '2026-12-05T00:00:00.000Z'
		});

		const result = await readTaskActivity(db, pm, 1);
		if (result.status !== 200) throw new Error('Activity result should be 200');
		const update = result.body.find((item) => item.action === 'update task');

		expect(result.status).toBe(200);
		expect(update?.before).toEqual({ assigneeId: 'Dev' });
		expect(update?.after).toEqual({ assigneeId: 'Other Dev' });
	});
});

describe('log aktivitas proyek (database)', () => {
	it('hanya memuat log proyek itu, berurutan', async () => {
		const result = await projectLog(db, 1);

		expect(result.map((l) => l.id)).toEqual([1, 2]);
	});
});

describe('akses log aktivitas (tantangan A4)', () => {
	it('PM anggota proyek boleh dan mendapat log proyeknya', async () => {
		const result = await readLog(db, pm, 1);

		expect(result.status).toBe(200);
		expect(Array.isArray(result.body) && result.body.length).toBe(2);
	});

	it('Developer anggota proyek ditolak karena rolenya', async () => {
		expect((await readLog(db, dev, 1)).status).toBe(403);
	});

	it('Client dari klien lain mendapat 404, bukan 403', async () => {
		expect((await readLog(db, client2, 1)).status).toBe(404);
	});

	it('proyek yang tidak ada mendapat 404', async () => {
		expect((await readLog(db, admin, 99)).status).toBe(404);
	});
});

describe('riwayat keputusan klien (database)', () => {
	beforeEach(async () => {
		await db.insert(approval).values([
			{
				id: 1,
				taskId: 1,
				projectId: 1,
				clientUserId: 4,
				decision: 'Revision',
				reason: 'Fix the colors',
				createdAt: '2026-12-02T00:00:00.000Z'
			},
			{
				id: 2,
				taskId: 1,
				projectId: 1,
				clientUserId: 4,
				decision: 'Approved',
				reason: null,
				createdAt: '2026-12-03T00:00:00.000Z'
			}
		]);
	});

	it('Client pemilik melihat riwayat berurutan, revisi lalu persetujuan', async () => {
		const result = await decisionHistory(db, client1, 1);

		expect(result?.map((h) => h.decision)).toEqual(['Revision', 'Approved']);
		expect(result?.[0].reason).toBe('Fix the colors');
		expect(result?.map((h) => h.clientName)).toEqual(['C1', 'C1']);
	});

	it('Client dari klien lain mendapat null (jadi 404)', async () => {
		expect(await decisionHistory(db, client2, 1)).toBeNull();
	});

	it('task yang tidak ada mendapat null', async () => {
		expect(await decisionHistory(db, admin, 99)).toBeNull();
	});
});
