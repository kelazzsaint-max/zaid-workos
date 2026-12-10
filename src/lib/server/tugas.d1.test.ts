import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { activityLog, approval, client, project, projectMember, task, user } from './db/schema.ts';
import { ambilTugas, bacaLog, daftarTugas, logProyek, riwayatKeputusan } from './tugas.ts';

const db = getDb(env.DB);

const admin = { id: 1, role: 'Admin', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const devLain = { id: 6, role: 'Developer', clientId: null };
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
		{ id: 1, name: 'Klien Satu' },
		{ id: 2, name: 'Klien Dua' }
	]);
	await db.insert(user).values([
		{ id: 1, name: 'Admin', email: 'a@x.com', passwordHash: 'x', role: 'Admin' },
		{ id: 2, name: 'PM', email: 'p@x.com', passwordHash: 'x', role: 'PM' },
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 4, name: 'C1', email: 'c1@x.com', passwordHash: 'x', role: 'Client', clientId: 1 },
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 },
		{ id: 6, name: 'Dev Lain', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db.insert(project).values([
		{ id: 1, name: 'Proyek 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 },
		{ id: 2, name: 'Proyek 2', clientId: 2, deadline: '2026-12-31', createdBy: 2 }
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
			action: 'ubah status task',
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
			action: 'ubah status task',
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
			action: 'ubah status task',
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
	it('Admin melihat semua task', async () => {
		expect((await daftarTugas(db, admin)).length).toBe(3);
	});

	it('Client1 hanya melihat task proyek klien-nya', async () => {
		const hasil = await daftarTugas(db, client1);

		expect(hasil.length).toBe(2);
		expect(hasil.every((t) => t.projectId === 1)).toBe(true);
	});

	it('Client2 hanya melihat task proyek klien-nya', async () => {
		const hasil = await daftarTugas(db, client2);

		expect(hasil.length).toBe(1);
		expect(hasil[0].projectId).toBe(2);
	});

	it('Developer anggota hanya melihat task proyek yang diikuti', async () => {
		const hasil = await daftarTugas(db, dev);

		expect(hasil.length).toBe(2);
		expect(hasil.every((t) => t.projectId === 1)).toBe(true);
	});

	it('Developer yang bukan anggota proyek apa pun melihat daftar kosong', async () => {
		expect(await daftarTugas(db, devLain)).toEqual([]);
	});

	it('Client pemilik bisa membuka detail task miliknya', async () => {
		const hasil = await ambilTugas(db, client1, 1);

		expect(hasil?.title).toBe('Task 1');
	});

	it('Client dari klien lain tidak bisa membuka task (hasil null)', async () => {
		expect(await ambilTugas(db, client2, 1)).toBeNull();
	});

	it('task yang tidak ada menghasilkan null', async () => {
		expect(await ambilTugas(db, admin, 99)).toBeNull();
	});
});

describe('log aktivitas proyek (database)', () => {
	it('hanya memuat log proyek itu, berurutan', async () => {
		const hasil = await logProyek(db, 1);

		expect(hasil.map((l) => l.id)).toEqual([1, 2]);
	});
});

describe('akses log aktivitas (tantangan A4)', () => {
	it('PM anggota proyek boleh dan mendapat log proyeknya', async () => {
		const hasil = await bacaLog(db, pm, 1);

		expect(hasil.status).toBe(200);
		expect(Array.isArray(hasil.body) && hasil.body.length).toBe(2);
	});

	it('Developer anggota proyek ditolak karena rolenya', async () => {
		expect((await bacaLog(db, dev, 1)).status).toBe(403);
	});

	it('Client dari klien lain mendapat 404, bukan 403', async () => {
		expect((await bacaLog(db, client2, 1)).status).toBe(404);
	});

	it('proyek yang tidak ada mendapat 404', async () => {
		expect((await bacaLog(db, admin, 99)).status).toBe(404);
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
				reason: 'Perbaiki warna',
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
		const hasil = await riwayatKeputusan(db, client1, 1);

		expect(hasil?.map((h) => h.decision)).toEqual(['Revision', 'Approved']);
		expect(hasil?.[0].reason).toBe('Perbaiki warna');
	});

	it('Client dari klien lain mendapat null (jadi 404)', async () => {
		expect(await riwayatKeputusan(db, client2, 1)).toBeNull();
	});

	it('task yang tidak ada mendapat null', async () => {
		expect(await riwayatKeputusan(db, admin, 99)).toBeNull();
	});
});
