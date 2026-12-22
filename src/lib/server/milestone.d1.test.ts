import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { activityLog, client, milestone, project, projectMember, task, user } from './db/schema.ts';
import { projectLog } from './tasks.ts';
import { createMilestone, listMilestones } from './milestone.ts';

const db = getDb(env.DB);

const pm = { id: 2, role: 'PM', clientId: null };
const outsidePm = { id: 7, role: 'PM', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

beforeEach(async () => {
	await db.delete(activityLog);
	await db.delete(task);
	await db.delete(milestone);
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
		{ id: 7, name: 'Outside PM', email: 'p2@x.com', passwordHash: 'x', role: 'PM' }
	]);
	await db
		.insert(project)
		.values({ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(milestone).values({ id: 1, projectId: 1, title: 'Initial Milestone' });
	await db.insert(task).values([
		{ id: 1, projectId: 1, milestoneId: 1, title: 'Task 1', status: 'Approved' },
		{ id: 2, projectId: 1, milestoneId: 1, title: 'Task 2', status: 'In Progress' },
		{ id: 3, projectId: 1, milestoneId: 1, title: 'Task 3', status: 'To Do' },
		{ id: 4, projectId: 1, title: 'Task 4 without milestone', status: 'Approved' }
	]);
});

describe('milestone (database)', () => {
	it('PM anggota membuat milestone: tersimpan dan log tercatat', async () => {
		const result = await createMilestone(env.DB, pm, 1, {
			title: 'Beta Release',
			dueDate: '2027-01-15'
		});
		const id = (result.body as { id: number }).id;
		const [m] = await db.select().from(milestone).where(eq(milestone.id, id));
		const log = await projectLog(db, 1);

		expect(result.status).toBe(201);
		expect(m.title).toBe('Beta Release');
		expect(m.dueDate).toBe('2027-01-15');
		expect(log.length).toBe(1);
		expect(log[0].action).toBe('create milestone');
		expect(log[0].after).toBe('Beta Release');
	});

	it('Developer anggota tidak boleh membuat milestone (403)', async () => {
		const result = await createMilestone(env.DB, dev, 1, { title: 'X' });

		expect(result.status).toBe(403);
		expect((await db.select().from(milestone)).length).toBe(1);
	});

	it('PM yang bukan anggota proyek mendapat 404', async () => {
		expect((await createMilestone(env.DB, outsidePm, 1, { title: 'X' })).status).toBe(404);
	});

	it('title kosong ditolak 400', async () => {
		expect((await createMilestone(env.DB, pm, 1, { title: '  ' })).status).toBe(400);
	});

	it('format dueDate yang salah ditolak 400', async () => {
		expect(
			(await createMilestone(env.DB, pm, 1, { title: 'X', dueDate: '15-01-2027' })).status
		).toBe(400);
	});

	it('daftar milestone memuat progres: jumlah task dan jumlah Approved', async () => {
		const result = await listMilestones(db, client1, 1);

		expect(result?.length).toBe(1);
		expect(result?.[0].taskCount).toBe(3);
		expect(result?.[0].approvedCount).toBe(1);
	});

	it('Client dari klien lain tidak bisa melihat daftar milestone (null)', async () => {
		expect(await listMilestones(db, client2, 1)).toBeNull();
	});
});
