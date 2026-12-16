import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, comment, project, projectMember, task, user } from './db/schema.ts';
import { daftarKomentar, tulisKomentar } from './comments.ts';

const db = getDb(env.DB);

const dev = { id: 3, role: 'Developer', clientId: null };
const devLuar = { id: 6, role: 'Developer', clientId: null };
const client1 = { id: 4, role: 'Client', clientId: 1 };
const client2 = { id: 5, role: 'Client', clientId: 2 };

beforeEach(async () => {
	await db.delete(comment);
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
	await db
		.insert(project)
		.values({ id: 1, name: 'Proyek 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values({ id: 1, projectId: 1, title: 'Task 1' });
});

describe('komentar task (database)', () => {
	it('Client pemilik menulis komentar: tersimpan dengan penulis dan waktu', async () => {
		const hasil = await tulisKomentar(db, client1, 1, '  Tolong perbaiki warnanya  ');
		const [tersimpan] = await db.select().from(comment).where(eq(comment.taskId, 1));

		expect(hasil.status).toBe(201);
		expect(tersimpan.userId).toBe(4);
		expect(tersimpan.body).toBe('Tolong perbaiki warnanya');
		expect(typeof tersimpan.createdAt).toBe('string');
	});

	it('Developer anggota proyek boleh menulis komentar', async () => {
		expect((await tulisKomentar(db, dev, 1, 'Siap, dikerjakan')).status).toBe(201);
	});

	it('Developer yang bukan anggota proyek mendapat 404 saat menulis', async () => {
		const hasil = await tulisKomentar(db, devLuar, 1, 'Mengintip');

		expect(hasil.status).toBe(404);
		expect((await db.select().from(comment)).length).toBe(0);
	});

	it('Client dari klien lain tidak bisa membaca komentar (null)', async () => {
		await tulisKomentar(db, client1, 1, 'Rahasia proyek');

		expect(await daftarKomentar(db, client2, 1)).toBeNull();
	});

	it('komentar kosong ditolak 400 dan tidak tersimpan', async () => {
		const hasil = await tulisKomentar(db, dev, 1, '   ');

		expect(hasil.status).toBe(400);
		expect((await db.select().from(comment)).length).toBe(0);
	});

	it('komentar lebih dari 2000 karakter ditolak 400', async () => {
		expect((await tulisKomentar(db, dev, 1, 'a'.repeat(2001))).status).toBe(400);
	});

	it('daftar komentar berurutan dan memuat nama penulis', async () => {
		await tulisKomentar(db, dev, 1, 'Pertama');
		await tulisKomentar(db, client1, 1, 'Kedua');
		const hasil = await daftarKomentar(db, client1, 1);

		expect(hasil?.map((k) => k.body)).toEqual(['Pertama', 'Kedua']);
		expect(hasil?.map((k) => k.penulis)).toEqual(['Dev', 'C1']);
	});

	it('task yang tidak ada: baca null, tulis 404', async () => {
		expect(await daftarKomentar(db, dev, 99)).toBeNull();
		expect((await tulisKomentar(db, dev, 99, 'Halo')).status).toBe(404);
	});
});
