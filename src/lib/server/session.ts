import { and, eq, gt } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { session, user } from './db/schema.ts';

type Db = ReturnType<typeof getDb>;

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Membuat sesi login baru di database dan mengembalikan kode acaknya untuk disimpan di cookie.
export async function createSession(db: Db, userId: number): Promise<string> {
	const id = crypto.randomUUID();
	const sekarang = new Date();

	await db.insert(session).values({
		id,
		userId,
		createdAt: sekarang.toISOString(),
		expiresAt: new Date(sekarang.getTime() + SESSION_TTL_MS).toISOString()
	});

	return id;
}

// Mencari pengguna dari kode sesi; hanya sesi yang belum kedaluwarsa yang berlaku.
export async function getUserFromSession(db: Db, token: string) {
	const [baris] = await db
		.select({ id: user.id, name: user.name, role: user.role, clientId: user.clientId })
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(and(eq(session.id, token), gt(session.expiresAt, new Date().toISOString())))
		.limit(1);

	return baris ?? null;
}

// Menghapus sesi dari database saat logout supaya kodenya langsung tidak berlaku.
export async function deleteSession(db: Db, token: string): Promise<void> {
	await db.delete(session).where(eq(session.id, token));
}
