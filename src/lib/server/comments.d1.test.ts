import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, comment, project, projectMember, task, user } from './db/schema.ts';
import { listComments, writeComment } from './comments.ts';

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
	await db
		.insert(project)
		.values({ id: 1, name: 'Project 1', clientId: 1, deadline: '2026-12-31', createdBy: 2 });
	await db.insert(projectMember).values([
		{ userId: 2, projectId: 1, joinedAt: '2026-12-01' },
		{ userId: 3, projectId: 1, joinedAt: '2026-12-01' }
	]);
	await db.insert(task).values({ id: 1, projectId: 1, title: 'Task 1' });
});

describe('komentar task (database)', () => {
	it('Client pemilik menulis komentar: tersimpan dengan penulis dan waktu', async () => {
		const hasil = await writeComment(db, client1, 1, '  Please fix the colors  ');
		const [tersimpan] = await db.select().from(comment).where(eq(comment.taskId, 1));

		expect(hasil.status).toBe(201);
		expect(tersimpan.userId).toBe(4);
		expect(tersimpan.body).toBe('Please fix the colors');
		expect(typeof tersimpan.createdAt).toBe('string');
	});

	it('Developer anggota proyek boleh menulis komentar', async () => {
		expect((await writeComment(db, dev, 1, 'Sure, working on it')).status).toBe(201);
	});

	it('Developer yang bukan anggota proyek mendapat 404 saat menulis', async () => {
		const hasil = await writeComment(db, devLuar, 1, 'Peeking');

		expect(hasil.status).toBe(404);
		expect((await db.select().from(comment)).length).toBe(0);
	});

	it('Client dari klien lain tidak bisa membaca komentar (null)', async () => {
		await writeComment(db, client1, 1, 'Confidential project note');

		expect(await listComments(db, client2, 1)).toBeNull();
	});

	it('komentar kosong ditolak 400 dan tidak tersimpan', async () => {
		const hasil = await writeComment(db, dev, 1, '   ');

		expect(hasil.status).toBe(400);
		expect((await db.select().from(comment)).length).toBe(0);
	});

	it('komentar lebih dari 2000 karakter ditolak 400', async () => {
		expect((await writeComment(db, dev, 1, 'a'.repeat(2001))).status).toBe(400);
	});

	it('daftar komentar berurutan dan memuat nama penulis', async () => {
		await writeComment(db, dev, 1, 'First');
		await writeComment(db, client1, 1, 'Second');
		const hasil = await listComments(db, client1, 1);

		expect(hasil?.map((k) => k.body)).toEqual(['First', 'Second']);
		expect(hasil?.map((k) => k.author)).toEqual(['Dev', 'C1']);
	});

	it('task yang tidak ada: baca null, tulis 404', async () => {
		expect(await listComments(db, dev, 99)).toBeNull();
		expect((await writeComment(db, dev, 99, 'Hello')).status).toBe(404);
	});
});
