import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, project, projectMember, user } from './db/schema.ts';
import { punyaAkses } from './akses-db.ts';

const db = getDb(env.DB);

const admin = { id: 1, role: 'Admin', clientId: null };
const pm = { id: 2, role: 'PM', clientId: null };
const dev = { id: 3, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

beforeEach(async () => {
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
		{ id: 5, name: 'C2', email: 'c2@x.com', passwordHash: 'x', role: 'Client', clientId: 2 }
	]);
	await db.insert(project).values([
		{ id: 1, name: 'Proyek 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 },
		{ id: 2, name: 'Proyek 2', clientId: 2, deadline: '2026-12-31', createdBy: 2 }
	]);
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
});

describe('punyaAkses (database)', () => {
	it('Admin boleh melihat semua proyek', async () => {
		expect(await punyaAkses(db, admin, 2)).toBe(true);
	});

	it('PM anggota boleh', async () => {
		expect(await punyaAkses(db, pm, 1)).toBe(true);
	});

	it('Developer yang bukan anggota ditolak', async () => {
		expect(await punyaAkses(db, dev, 2)).toBe(false);
	});

	it('Client pemilik proyek boleh', async () => {
		expect(await punyaAkses(db, client1, 1)).toBe(true);
	});

	it('Client dari klien lain ditolak', async () => {
		expect(await punyaAkses(db, client2, 1)).toBe(false);
	});

	it('proyek yang tidak ada ditolak', async () => {
		expect(await punyaAkses(db, admin, 99)).toBe(false);
	});
});
