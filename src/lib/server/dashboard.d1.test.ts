import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, project, projectMember, task, user } from './db/schema.ts';
import { dashboard } from './dashboard.ts';

const db = getDb(env.DB);
const HARI_INI = '2026-12-16';

const admin = { id: 1, role: 'Admin', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const devLuar = { id: 6, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

beforeEach(async () => {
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
		{ id: 2, name: 'PM', email: 'p@x.com', passwordHash: 'x', role: 'PM' },
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 4, name: 'C1', email: 'c1@x.com', passwordHash: 'x', role: 'Client', clientId: 1 },
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 },
		{ id: 6, name: 'Dev Luar', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db.insert(project).values([
		{ id: 1, name: 'Proyek 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 },
		{ id: 2, name: 'Proyek 2', clientId: 2, deadline: '2026-12-31', createdBy: 2 },
		{ id: 3, name: 'Proyek 3', clientId: 2, deadline: '2026-12-31', createdBy: 2 }
	]);
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values([
		{ id: 1, projectId: 1, title: 'T1', status: 'Approved', dueDate: '2026-12-01' },
		{ id: 2, projectId: 1, title: 'T2', status: 'In Progress', dueDate: '2026-12-10' },
		{ id: 3, projectId: 1, title: 'T3', status: 'To Do', dueDate: '2026-12-20' },
		{ id: 4, projectId: 1, title: 'T4', status: 'In Review', dueDate: null },
		{ id: 5, projectId: 1, title: 'T5', status: 'Revision', dueDate: '2026-12-15' },
		{ id: 6, projectId: 2, title: 'T6', status: 'In Progress', dueDate: '2026-12-01' },
		{ id: 7, projectId: 2, title: 'T7', status: 'To Do', dueDate: '2026-12-05' },
		{ id: 8, projectId: 1, title: 'T8', status: 'To Do', dueDate: '2026-12-16' }
	]);
});

describe('dashboard (database)', () => {
	it('progres proyek: jumlah task, jumlah Approved, dan persen selesai', async () => {
		const hasil = await dashboard(db, client1, HARI_INI);

		expect(hasil.proyek.length).toBe(1);
		expect(hasil.proyek[0].jumlahTask).toBe(6);
		expect(hasil.proyek[0].jumlahApproved).toBe(1);
		expect(hasil.proyek[0].persenSelesai).toBe(17);
	});

	it('proyek tanpa task punya persen selesai 0', async () => {
		const hasil = await dashboard(db, client2, HARI_INI);
		const proyekKosong = hasil.proyek.find((p) => p.id === 3);

		expect(hasil.proyek.length).toBe(2);
		expect(proyekKosong?.jumlahTask).toBe(0);
		expect(proyekKosong?.persenSelesai).toBe(0);
	});

	it('tugas terlambat: lewat tenggat dan belum Approved', async () => {
		const hasil = await dashboard(db, admin, HARI_INI);

		expect(hasil.tugasTerlambat.map((t) => t.id)).toEqual([2, 5, 6, 7]);
	});

	it('task Approved tidak pernah dianggap terlambat', async () => {
		const hasil = await dashboard(db, admin, HARI_INI);

		expect(hasil.tugasTerlambat.map((t) => t.id)).not.toContain(1);
	});

	it('tenggat yang jatuh hari ini belum dianggap terlambat', async () => {
		const hasil = await dashboard(db, admin, HARI_INI);

		expect(hasil.tugasTerlambat.map((t) => t.id)).not.toContain(8);
	});

	it('pekerjaan aktif: In Progress, In Review, dan Revision', async () => {
		const hasil = await dashboard(db, admin, HARI_INI);

		expect(hasil.pekerjaanAktif.map((t) => t.id)).toEqual([2, 4, 5, 6]);
	});

	it('Client hanya melihat data proyek klien-nya', async () => {
		const hasil = await dashboard(db, client1, HARI_INI);

		expect(hasil.proyek.map((p) => p.id)).toEqual([1]);
		expect(hasil.tugasTerlambat.map((t) => t.id)).toEqual([2, 5]);
		expect(hasil.pekerjaanAktif.map((t) => t.id)).toEqual([2, 4, 5]);
	});

	it('Developer anggota hanya melihat proyek yang diikuti', async () => {
		const hasil = await dashboard(db, dev, HARI_INI);

		expect(hasil.proyek.map((p) => p.id)).toEqual([1]);
		expect(hasil.tugasTerlambat.map((t) => t.id)).toEqual([2, 5]);
	});

	it('pengguna tanpa proyek mendapat dashboard kosong', async () => {
		const hasil = await dashboard(db, devLuar, HARI_INI);

		expect(hasil).toEqual({ proyek: [], tugasTerlambat: [], pekerjaanAktif: [] });
	});
});
