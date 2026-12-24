import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { activityLog, client, project, projectMember, user } from './db/schema.ts';
import { projectLog } from './tasks.ts';
import {
	getProject,
	createProject,
	listProjects,
	addMember,
	isValidDate,
	listClients,
	listUsers,
	listProjectMembers,
	todayInJakarta
} from './projects.ts';

const db = getDb(env.DB);

const admin = { id: 1, role: 'Admin', clientId: null };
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
		{ id: 1, name: 'Admin', email: 'admin@x.com', passwordHash: 'secret', role: 'Admin' },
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
	it('setiap role menerima clientName proyek yang boleh dilihatnya', async () => {
		const adminProjects = await listProjects(db, admin);
		const pmProjects = await listProjects(db, pm);
		const devProjects = await listProjects(db, dev);
		const clientProjects = await listProjects(db, client1);

		expect(adminProjects[0].clientName).toBe('Client One');
		expect(pmProjects[0].clientName).toBe('Client One');
		expect(devProjects[0].clientName).toBe('Client One');
		expect(clientProjects[0].clientName).toBe('Client One');
	});

	it('Client tidak menerima nama klien lain dari daftar proyek', async () => {
		await db.insert(project).values({
			id: 2,
			name: 'Project 2',
			clientId: 2,
			deadline: '2027-01-31',
			createdBy: 7
		});

		const ownProjects = await listProjects(db, client2);
		const otherProjects = await listProjects(db, client1);

		expect(ownProjects).toHaveLength(1);
		expect(ownProjects[0].clientName).toBe('Client Two');
		expect(otherProjects).toHaveLength(1);
		expect(JSON.stringify(otherProjects)).not.toContain('Client Two');
	});

	it('deadline ditolak kalau lewat hari ini WIB dan diterima untuk hari ini atau sesudahnya', async () => {
		const now = new Date('2026-12-24T10:00:00.000Z');
		const today = todayInJakarta(now);
		const yesterday = '2026-12-23';
		const tomorrow = '2026-12-25';

		expect(today).toBe('2026-12-24');
		const pastResult = await createProject(
			env.DB,
			pm,
			{ name: 'Past deadline', clientId: 1, deadline: yesterday },
			now
		);
		expect(pastResult.status).toBe(422);
		expect(pastResult.body).toEqual({ message: 'Deadline cannot be before today' });
		expect(
			(
				await createProject(
					env.DB,
					pm,
					{ name: 'Today deadline', clientId: 1, deadline: today },
					now
				)
			).status
		).toBe(201);
		expect(
			(
				await createProject(
					env.DB,
					pm,
					{ name: 'Future deadline', clientId: 1, deadline: tomorrow },
					now
				)
			).status
		).toBe(201);
	});

	it('daftar klien dan pengguna: tanpa sesi ditolak 401', async () => {
		expect((await listClients(db, null)).status).toBe(401);
		expect((await listUsers(db, null)).status).toBe(401);
		expect((await listProjectMembers(db, null, 1)).status).toBe(401);
	});

	it('Developer dan Client tidak boleh melihat daftar klien atau pengguna (403)', async () => {
		expect((await listClients(db, dev)).status).toBe(403);
		expect((await listUsers(db, dev)).status).toBe(403);
		expect((await listClients(db, client1)).status).toBe(403);
		expect((await listUsers(db, client1)).status).toBe(403);
	});

	it('Admin dapat melihat semua klien dan pengguna tanpa passwordHash', async () => {
		const clients = await listClients(db, admin);
		const users = await listUsers(db, admin);

		expect(clients.status).toBe(200);
		expect(clients.body).toEqual([
			{ id: 1, name: 'Client One' },
			{ id: 2, name: 'Client Two' }
		]);
		expect(users.status).toBe(200);
		expect(users.body).toEqual([
			{ id: 2, name: 'PM', role: 'PM' },
			{ id: 3, name: 'Dev', role: 'Developer' },
			{ id: 6, name: 'Other Dev', role: 'Developer' },
			{ id: 7, name: 'Other PM', role: 'PM' }
		]);
		expect(JSON.stringify(users.body)).not.toContain('passwordHash');
		expect(JSON.stringify(users.body)).not.toContain('secret');
		expect(JSON.stringify(users.body)).not.toContain('Client');
	});

	it('Admin dan PM anggota dapat melihat anggota proyek (200)', async () => {
		const adminResult = await listProjectMembers(db, admin, 1);
		const pmResult = await listProjectMembers(db, pm, 1);

		expect(adminResult.status).toBe(200);
		expect(pmResult.status).toBe(200);
		expect(pmResult.body).toEqual([
			{
				id: 2,
				name: 'PM',
				role: 'PM',
				joinedAt: '2026-12-01'
			},
			{
				id: 3,
				name: 'Dev',
				role: 'Developer',
				joinedAt: '2026-12-01'
			}
		]);
		expect(JSON.stringify(pmResult.body)).not.toContain('passwordHash');
	});

	it('akses proyek diperiksa sebelum role pada daftar anggota', async () => {
		expect((await listProjectMembers(db, otherPm, 1)).status).toBe(404);
		expect((await listProjectMembers(db, client2, 1)).status).toBe(404);
		expect((await listProjectMembers(db, dev, 1)).status).toBe(403);
		expect((await listProjectMembers(db, client1, 1)).status).toBe(403);
		expect((await listProjectMembers(db, admin, 99)).status).toBe(404);
	});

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
