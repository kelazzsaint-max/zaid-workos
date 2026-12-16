import { and, desc, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { notification } from './db/schema.ts';

type Db = ReturnType<typeof getDb>;

export function daftarNotifikasi(db: Db, userId: number) {
	return db
		.select()
		.from(notification)
		.where(eq(notification.userId, userId))
		.orderBy(desc(notification.id));
}

export async function tandaiDibaca(db: Db, userId: number, id: number) {
	const [diubah] = await db
		.update(notification)
		.set({ isRead: true })
		.where(and(eq(notification.id, id), eq(notification.userId, userId)))
		.returning();

	if (!diubah) return { status: 404, body: { pesan: 'Notifikasi tidak ditemukan' } };
	return { status: 200, body: diubah };
}
