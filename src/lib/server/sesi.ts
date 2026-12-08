import { and, eq, gt } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { session, user } from './db/schema.ts';

type Db = ReturnType<typeof getDb>;

const MASA_BERLAKU_MS = 7 * 24 * 60 * 60 * 1000;

export async function buatSesi(db: Db, userId: number): Promise<string> {
	const id = crypto.randomUUID();
	const sekarang = new Date();

	await db.insert(session).values({
		id,
		userId,
		createdAt: sekarang.toISOString(),
		expiresAt: new Date(sekarang.getTime() + MASA_BERLAKU_MS).toISOString()
	});

	return id;
}

export async function penggunaDariSesi(db: Db, token: string) {
	const [baris] = await db
		.select({ id: user.id, nama: user.name, role: user.role, clientId: user.clientId })
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(and(eq(session.id, token), gt(session.expiresAt, new Date().toISOString())))
		.limit(1);

	return baris ?? null;
}

export async function hapusSesi(db: Db, token: string): Promise<void> {
	await db.delete(session).where(eq(session.id, token));
}
