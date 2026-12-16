import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { notification, user } from './db/schema.ts';
import { daftarNotifikasi, tandaiDibaca } from './notifications.ts';

const db = getDb(env.DB);

beforeEach(async () => {
	await db.delete(notification);
	await db.delete(user);

	await db.insert(user).values([
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 4, name: 'Dev Dua', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db.insert(notification).values([
		{ id: 1, userId: 3, message: 'Pertama', createdAt: '2026-12-01T00:00:00.000Z' },
		{ id: 2, userId: 3, message: 'Kedua', createdAt: '2026-12-02T00:00:00.000Z' },
		{ id: 3, userId: 4, message: 'Milik orang lain', createdAt: '2026-12-03T00:00:00.000Z' }
	]);
});

describe('notifikasi (database)', () => {
	it('hanya memuat notifikasi milik sendiri, terbaru di atas', async () => {
		const hasil = await daftarNotifikasi(db, 3);

		expect(hasil.map((n) => n.message)).toEqual(['Kedua', 'Pertama']);
	});

	it('notifikasi baru belum dibaca', async () => {
		const hasil = await daftarNotifikasi(db, 3);

		expect(hasil.every((n) => n.isRead === false)).toBe(true);
	});

	it('menandai notifikasi sendiri sebagai dibaca', async () => {
		const hasil = await tandaiDibaca(db, 3, 1);
		const [n] = await db.select().from(notification).where(eq(notification.id, 1));

		expect(hasil.status).toBe(200);
		expect(n.isRead).toBe(true);
	});

	it('menandai dua kali tetap berhasil', async () => {
		await tandaiDibaca(db, 3, 1);

		expect((await tandaiDibaca(db, 3, 1)).status).toBe(200);
	});

	it('notifikasi milik orang lain mendapat 404 dan tidak berubah', async () => {
		const hasil = await tandaiDibaca(db, 3, 3);
		const [n] = await db.select().from(notification).where(eq(notification.id, 3));

		expect(hasil.status).toBe(404);
		expect(n.isRead).toBe(false);
	});

	it('notifikasi yang tidak ada mendapat 404', async () => {
		expect((await tandaiDibaca(db, 3, 99)).status).toBe(404);
	});
});
