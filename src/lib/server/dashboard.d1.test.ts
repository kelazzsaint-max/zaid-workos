import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, project, projectMember, task, user } from './db/schema.ts';
import { dashboard } from './dashboard.ts';

const db = getDb(env.DB);
const TODAY = '2026-12-16';

const admin = { id: 1, role: 'Admin', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const outsideDev = { id: 6, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

beforeEach(async () => {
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
		{ id: 6, name: 'Outside Dev', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db.insert(project).values([
		{ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 },
		{ id: 2, name: 'Project 2', clientId: 2, deadline: '2026-12-31', createdBy: 2 },
		{ id: 3, name: 'Project 3', clientId: 2, deadline: '2026-12-31', createdBy: 2 }
	]);
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values([
		{ id: 1, projectId: 1, title: 'T1', status: 'Approved', assigneeId: 3, dueDate: '2026-12-01' },
		{
			id: 2,
			projectId: 1,
			title: 'T2',
			status: 'In Progress',
			assigneeId: 3,
			dueDate: '2026-12-10'
		},
		{ id: 3, projectId: 1, title: 'T3', status: 'To Do', dueDate: '2026-12-20' },
		{ id: 4, projectId: 1, title: 'T4', status: 'In Review', assigneeId: 3, dueDate: null },
		{ id: 5, projectId: 1, title: 'T5', status: 'Revision', assigneeId: 3, dueDate: '2026-12-15' },
		{
			id: 6,
			projectId: 2,
			title: 'T6',
			status: 'In Progress',
			assigneeId: 5,
			dueDate: '2026-12-01'
		},
		{ id: 7, projectId: 2, title: 'T7', status: 'To Do', dueDate: '2026-12-05' },
		{ id: 8, projectId: 1, title: 'T8', status: 'To Do', dueDate: '2026-12-16' }
	]);
});

describe('dashboard (database)', () => {
	it('lateTasks dan activeTasks menyertakan projectName dan assigneeName', async () => {
		const result = await dashboard(db, admin, TODAY);
		const late = result.lateTasks.find((task) => task.id === 2);
		const active = result.activeTasks.find((task) => task.id === 4);
		const unassigned = result.activeTasks.find((task) => task.id === 2);

		expect(late?.projectName).toBe('Project 1');
		expect(late?.assigneeName).toBe('Dev');
		expect(active?.projectName).toBe('Project 1');
		expect(active?.assigneeName).toBe('Dev');
		expect(unassigned?.assigneeName).toBe('Dev');
	});

	it('task tanpa assignee menghasilkan assigneeName null', async () => {
		await db.update(task).set({ assigneeId: null }).where(eq(task.id, 2));

		const result = await dashboard(db, admin, TODAY);
		const active = result.activeTasks.find((item) => item.id === 2);

		expect(active?.assigneeName).toBeNull();
		expect(active?.projectName).toBe('Project 1');
	});

	it('progres proyek: jumlah task, jumlah Approved, dan persen selesai', async () => {
		const result = await dashboard(db, client1, TODAY);

		expect(result.projects.length).toBe(1);
		expect(result.projects[0].taskCount).toBe(6);
		expect(result.projects[0].approvedCount).toBe(1);
		expect(result.projects[0].percentComplete).toBe(17);
	});

	it('proyek tanpa task punya persen selesai 0', async () => {
		const result = await dashboard(db, client2, TODAY);
		const emptyProject = result.projects.find((p) => p.id === 3);

		expect(result.projects.length).toBe(2);
		expect(emptyProject?.taskCount).toBe(0);
		expect(emptyProject?.percentComplete).toBe(0);
	});

	it('tugas terlambat: lewat tenggat dan belum Approved', async () => {
		const result = await dashboard(db, admin, TODAY);

		expect(result.lateTasks.map((t) => t.id)).toEqual([2, 5, 6, 7]);
	});

	it('task Approved tidak pernah dianggap terlambat', async () => {
		const result = await dashboard(db, admin, TODAY);

		expect(result.lateTasks.map((t) => t.id)).not.toContain(1);
	});

	it('tenggat yang jatuh hari ini belum dianggap terlambat', async () => {
		const result = await dashboard(db, admin, TODAY);

		expect(result.lateTasks.map((t) => t.id)).not.toContain(8);
	});

	it('pekerjaan aktif: In Progress, In Review, dan Revision', async () => {
		const result = await dashboard(db, admin, TODAY);

		expect(result.activeTasks.map((t) => t.id)).toEqual([2, 4, 5, 6]);
	});

	it('Client hanya melihat data proyek klien-nya', async () => {
		const result = await dashboard(db, client1, TODAY);

		expect(result.projects.map((p) => p.id)).toEqual([1]);
		expect(result.lateTasks.map((t) => t.id)).toEqual([2, 5]);
		expect(result.activeTasks.map((t) => t.id)).toEqual([2, 4, 5]);
	});

	it('Developer anggota hanya melihat proyek yang diikuti', async () => {
		const result = await dashboard(db, dev, TODAY);

		expect(result.projects.map((p) => p.id)).toEqual([1]);
		expect(result.lateTasks.map((t) => t.id)).toEqual([2, 5]);
	});

	it('pengguna tanpa proyek mendapat dashboard kosong', async () => {
		const result = await dashboard(db, outsideDev, TODAY);

		expect(result).toEqual({ projects: [], lateTasks: [], activeTasks: [] });
	});
});
