import { asc, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { comment, user as tabelUser } from './db/schema.ts';
import { ambilTugas } from './tugas.ts';

type Db = ReturnType<typeof getDb>;
type Pengguna = { id: number; role: string; clientId: number | null };

const BATAS_PANJANG = 2000;

export async function daftarKomentar(db: Db, user: Pengguna, taskId: number) {
	const t = await ambilTugas(db, user, taskId);
	if (!t) return null;

	return db
		.select({
			id: comment.id,
			taskId: comment.taskId,
			userId: comment.userId,
			penulis: tabelUser.name,
			body: comment.body,
			createdAt: comment.createdAt
		})
		.from(comment)
		.innerJoin(tabelUser, eq(comment.userId, tabelUser.id))
		.where(eq(comment.taskId, taskId))
		.orderBy(asc(comment.id));
}

export async function tulisKomentar(db: Db, user: Pengguna, taskId: number, isi: unknown) {
	const t = await ambilTugas(db, user, taskId);
	if (!t) return { status: 404, body: { pesan: 'Task tidak ditemukan' } };

	const teks = typeof isi === 'string' ? isi.trim() : '';
	if (teks === '') {
		return { status: 400, body: { pesan: 'body wajib diisi' } };
	}
	if (teks.length > BATAS_PANJANG) {
		return { status: 400, body: { pesan: `body maksimal ${BATAS_PANJANG} karakter` } };
	}

	const [baru] = await db
		.insert(comment)
		.values({ taskId, userId: user.id, body: teks, createdAt: new Date().toISOString() })
		.returning();

	return { status: 201, body: baru };
}
