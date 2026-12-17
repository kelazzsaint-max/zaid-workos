import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import {
	activityLog,
	client,
	milestone,
	notification,
	project,
	projectMember,
	task,
	user
} from './db/schema.ts';
import { projectLog } from './tasks.ts';
import { createTask } from './create-task.ts';

const db = getDb(env.DB);

const pm = { id: 2, role: 'PM', clientId: null };
const pmLain = { id: 7, role: 'PM', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };

beforeEach(async () => {
	await db.delete(notification);
	await db.delete(activityLog);
	await db.delete(task);
	await db.delete(milestone);
	await db.delete(projectMember);
	await db.delete(project);
	await db.delete(user);
	await db.delete(client);

	await db.insert(client).values([
		{ id: 1, name: 'Klien Satu' },
		{ id: 2, name: 'Klien Dua' }
	]);
	await db.insert(user).values([
		{ id: 2, name: 'PM', email: 'p@x.com', passwordHash: 'x', role: 'PM' },
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 4, name: 'C1', email: 'c1@x.com', passwordHash: 'x', role: 'Client', clientId: 1 },
		{ id: 6, name: 'Dev Lain', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 7, name: 'PM Lain', email: 'p2@x.com', passwordHash: 'x', role: 'PM' }
	]);
	await db.insert(project).values([
		{ id: 1, name: 'Proyek 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 },
		{ id: 2, name: 'Proyek 2', clientId: 2, deadline: '2026-12-31', createdBy: 7 }
	]);
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 7, projectId: 2, joinedAt: '2026-12-01' }
	]);
	await db.insert(milestone).values([
		{ id: 1, projectId: 1, title: 'Milestone 1' },
		{ id: 2, projectId: 2, title: 'Milestone 2' }
	]);
});

describe('buat task (database)', () => {
	it('PM membuat task: tersimpan To Do versi 1, log dan notifikasi assignee tercatat', async () => {
		const hasil = await createTask(env.DB, pm, 1, {
			title: 'Task Baru',
			assigneeId: 3,
			priority: 'Tinggi',
			dueDate: '2026-12-20',
			milestoneId: 1
		});
		const t = hasil.body as { id: number };
		const [tersimpan] = await db.select().from(task).where(eq(task.id, t.id));
		const log = await projectLog(db, 1);
		const notif = await db.select().from(notification).where(eq(notification.userId, 3));

		expect(hasil.status).toBe(201);
		expect(tersimpan.status).toBe('To Do');
		expect(tersimpan.version).toBe(1);
		expect(tersimpan.priority).toBe('Tinggi');
		expect(log.length).toBe(1);
		expect(log[0].action).toBe('buat task');
		expect(notif.length).toBe(1);
		expect(notif[0].message).toBe('Kamu mendapat task baru: Task Baru');
		expect(notif[0].isRead).toBe(false);
	});

	it('task tanpa assignee tidak membuat notifikasi', async () => {
		const hasil = await createTask(env.DB, pm, 1, { title: 'Tanpa Pengerja' });

		expect(hasil.status).toBe(201);
		expect((await db.select().from(notification)).length).toBe(0);
	});

	it('Developer tidak boleh membuat task (403)', async () => {
		const hasil = await createTask(env.DB, dev, 1, { title: 'X' });

		expect(hasil.status).toBe(403);
		expect((await db.select().from(task)).length).toBe(0);
	});

	it('Client pemilik proyek tidak boleh membuat task (403)', async () => {
		expect((await createTask(env.DB, client1, 1, { title: 'X' })).status).toBe(403);
	});

	it('PM yang bukan anggota proyek mendapat 404', async () => {
		expect((await createTask(env.DB, pmLain, 1, { title: 'X' })).status).toBe(404);
	});

	it('title kosong ditolak 400', async () => {
		expect((await createTask(env.DB, pm, 1, { title: '   ' })).status).toBe(400);
	});

	it('priority yang tidak dikenal ditolak 400', async () => {
		expect((await createTask(env.DB, pm, 1, { title: 'X', priority: 'Super' })).status).toBe(400);
	});

	it('assignee yang bukan anggota proyek ditolak 422', async () => {
		expect((await createTask(env.DB, pm, 1, { title: 'X', assigneeId: 6 })).status).toBe(422);
	});

	it('assignee yang bukan Developer ditolak 422', async () => {
		expect((await createTask(env.DB, pm, 1, { title: 'X', assigneeId: 2 })).status).toBe(422);
	});

	it('milestone milik proyek lain ditolak 422', async () => {
		expect((await createTask(env.DB, pm, 1, { title: 'X', milestoneId: 2 })).status).toBe(422);
	});
});
