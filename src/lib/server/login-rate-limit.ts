import { and, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { loginAttempt } from './db/schema.ts';

const WINDOW_MS = 15 * 60 * 1000;

type Db = ReturnType<typeof getDb>;

// Menambah hitungan kegagalan secara atomik SEBELUM password diperiksa; mengembalikan jumlah percobaan saat ini.
export async function incrementAttempt(d1: D1Database, email: string, ip: string): Promise<number> {
	const now = new Date().toISOString();
	const cutoff = new Date(Date.now() - WINDOW_MS).toISOString();
	const result = await d1
		.prepare(
			`INSERT INTO login_attempt (email, ip, attempts, window_start)
			 VALUES (?, ?, 1, ?)
			 ON CONFLICT(email, ip) DO UPDATE SET
			   attempts = CASE WHEN window_start < ? THEN 1 ELSE attempts + 1 END,
			   window_start = CASE WHEN window_start < ? THEN ? ELSE window_start END
			 RETURNING attempts`
		)
		.bind(email, ip, now, cutoff, cutoff, now)
		.first<{ attempts: number }>();
	return result?.attempts ?? 1;
}

// Menghapus hitungan setelah login berhasil.
export async function clearAttempts(db: Db, email: string, ip: string): Promise<void> {
	await db.delete(loginAttempt).where(and(eq(loginAttempt.email, email), eq(loginAttempt.ip, ip)));
}
