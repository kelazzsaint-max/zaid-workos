import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { activityLog, client, project, projectMember, user } from './db/schema.ts';
import { projectLog } from './tasks.ts';
import { getProject, createProject, listProjects, addMember, isValidDate } from './projects.ts';

const db = getDb(env.DB);

const pm = { id: 2, role: 'PM', clientId: null };
const otherPm = { id: 7, role: 'PM', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

beforeEach(async () => {
	await db.delete(activityLog);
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
		{ id: 6, name: 'Other Dev', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 7, name: 'Other PM', email: 'p2@x.com', passwordHash: 'x', role: 'PM' }
	]);
	await db
		.insert(project)
		.values({ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
});

describe('proyek dan anggota (database)', () => {
	it('validasi tanggal menolak tanggal yang tidak ada dan menerima tanggal sah', () => {
		expect(isValidDate('2026-02-30')).toBe(false);
		expect(isValidDate('2026-02-31')).toBe(false);
		expect(isValidDate('2026-13-01')).toBe(false);
		expect(isValidDate('2026-12-31')).toBe(true);
		expect(isValidDate('2028-02-29')).toBe(true);
	});

	it('PM membuat proyek: tersimpan, PM jadi anggota, dan log tercatat', async () => {
		const result = await createProject(env.DB, pm, {
			name: 'New Project',
			clientId: 2,
			deadline: '2027-01-31'
		});
		const id = (result.body as { id: number }).id;
		const [membership] = await db
			.select()
			.from(projectMember)
			.where(eq(projectMember.projectId, id));
		const log = await projectLog(db, id);

		expect(result.status).toBe(201);
		expect(membership.userId).toBe(2);
		expect(log.length).toBe(1);
		expect(log[0].action).toBe('create project');
		expect(log[0].before).toBeNull();
		expect(log[0].after).toBe('New Project');
	});

	it('Developer tidak boleh membuat proyek (403)', async () => {
		const result = await createProject(env.DB, dev, {
			name: 'X',
			clientId: 1,
			deadline: '2027-01-31'
		});

		expect(result.status).toBe(403);
		expect((await db.select().from(project)).length).toBe(1);
	});

	it('klien yang tidak ada ditolak 422', async () => {
		const result = await createProject(env.DB, pm, {
			name: 'X',
			clientId: 99,
			deadline: '2027-01-31'
		});

		expect(result.status).toBe(422);
	});

	it('format deadline yang salah ditolak 400', async () => {
		const result = await createProject(env.DB, pm, {
			name: 'X',
			clientId: 1,
			deadline: '31-01-2027'
		});

		expect(result.status).toBe(400);
	});

	it('Client hanya melihat proyek milik klien-nya', async () => {
		expect((await listProjects(db, client1)).length).toBe(1);
		expect(await listProjects(db, client2)).toEqual([]);
	});

	it('Client dari klien lain tidak bisa membuka detail proyek (null)', async () => {
		expect(await getProject(db, client2, 1)).toBeNull();
		expect((await getProject(db, client1, 1))?.name).toBe('Project 1');
	});

	it('PM anggota menambah Developer: tersimpan dan log tercatat', async () => {
		const result = await addMember(env.DB, pm, 1, 6);
		const membership = await db.select().from(projectMember).where(eq(projectMember.projectId, 1));
		const log = await projectLog(db, 1);

		expect(result.status).toBe(201);
		expect(membership.map((a) => a.userId).sort()).toEqual([2, 3, 6]);
		expect(log[0].action).toBe('add member');
	});

	it('Developer anggota tidak boleh menambah anggota (403)', async () => {
		expect((await addMember(env.DB, dev, 1, 6)).status).toBe(403);
	});

	it('PM yang bukan anggota proyek mendapat 404', async () => {
		expect((await addMember(env.DB, otherPm, 1, 6)).status).toBe(404);
	});

	it('pengguna Client tidak bisa dijadikan anggota (422)', async () => {
		expect((await addMember(env.DB, pm, 1, 4)).status).toBe(422);
	});

	it('anggota yang sudah ada ditolak 409', async () => {
		expect((await addMember(env.DB, pm, 1, 3)).status).toBe(409);
	});
});
