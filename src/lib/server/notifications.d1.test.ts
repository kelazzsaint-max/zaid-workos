import { env } from 'cloudflare:workers';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { notification, user } from './db/schema.ts';
import { listNotifications, markAsRead } from './notifications.ts';

const db = getDb(env.DB);

beforeEach(async () => {
	await db.delete(notification);
	await db.delete(user);

	await db.insert(user).values([
		{ id: 3, name: 'Dev', email: 'd@x.com', passwordHash: 'x', role: 'Developer' },
		{ id: 4, name: 'Second Dev', email: 'd2@x.com', passwordHash: 'x', role: 'Developer' }
	]);
	await db.insert(notification).values([
		{ id: 1, userId: 3, message: 'First', createdAt: '2026-12-01T00:00:00.000Z' },
		{ id: 2, userId: 3, message: 'Second', createdAt: '2026-12-02T00:00:00.000Z' },
		{ id: 3, userId: 4, message: 'Belongs to someone else', createdAt: '2026-12-03T00:00:00.000Z' }
	]);
});

describe('notifikasi (database)', () => {
	it('hanya memuat notifikasi milik sendiri, terbaru di atas', async () => {
		const result = await listNotifications(db, 3);

		expect(result.map((n) => n.message)).toEqual(['Second', 'First']);
	});

	it('notifikasi baru belum dibaca', async () => {
		const result = await listNotifications(db, 3);

		expect(result.every((n) => n.isRead === false)).toBe(true);
	});

	it('menandai notifikasi sendiri sebagai dibaca', async () => {
		const result = await markAsRead(db, 3, 1);
		const [n] = await db.select().from(notification).where(eq(notification.id, 1));

		expect(result.status).toBe(200);
		expect(n.isRead).toBe(true);
	});

	it('menandai dua kali tetap berhasil', async () => {
		await markAsRead(db, 3, 1);

		expect((await markAsRead(db, 3, 1)).status).toBe(200);
	});

	it('notifikasi milik orang lain mendapat 404 dan tidak berubah', async () => {
		const result = await markAsRead(db, 3, 3);
		const [n] = await db.select().from(notification).where(eq(notification.id, 3));

		expect(result.status).toBe(404);
		expect(n.isRead).toBe(false);
	});

	it('notifikasi yang tidak ada mendapat 404', async () => {
		expect((await markAsRead(db, 3, 99)).status).toBe(404);
	});
});
