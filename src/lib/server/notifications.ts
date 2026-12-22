import { and, desc, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { notification } from './db/schema.ts';

type Db = ReturnType<typeof getDb>;

// Notifikasi milik pengguna sendiri, terbaru di atas.
export function listNotifications(db: Db, userId: number) {
	return db
		.select()
		.from(notification)
		.where(eq(notification.userId, userId))
		.orderBy(desc(notification.id));
}

// Menandai notifikasi milik sendiri sebagai dibaca; milik orang lain dijawab 404.
export async function markAsRead(db: Db, userId: number, id: number) {
	const [updated] = await db
		.update(notification)
		.set({ isRead: true })
		.where(and(eq(notification.id, id), eq(notification.userId, userId)))
		.returning();

	if (!updated) return { status: 404, body: { message: 'Notification not found' } };
	return { status: 200, body: updated };
}
