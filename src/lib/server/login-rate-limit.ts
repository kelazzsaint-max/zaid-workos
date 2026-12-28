import { and, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { loginAttempt } from './db/schema.ts';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type Db = ReturnType<typeof getDb>;

// Mengecek apakah kombinasi email+IP sedang terkunci (5 kegagalan dalam 15 menit).
export async function isLocked(db: Db, email: string, ip: string): Promise<boolean> {
	const now = Date.now();
	const cutoff = new Date(now - WINDOW_MS).toISOString();
	const [row] = await db
		.select()
		.from(loginAttempt)
		.where(and(eq(loginAttempt.email, email), eq(loginAttempt.ip, ip)))
		.limit(1);
	if (!row) return false;
	if (row.windowStart < cutoff) return false;
	return row.attempts >= MAX_ATTEMPTS;
}

// Mencatat satu kegagalan login secara atomik (upsert + increment dengan reset jendela).
export async function recordFailure(d1: D1Database, email: string, ip: string): Promise<void> {
	const now = new Date().toISOString();
	const cutoff = new Date(Date.now() - WINDOW_MS).toISOString();
	await d1
		.prepare(
			`INSERT INTO login_attempt (email, ip, attempts, window_start)
			 VALUES (?, ?, 1, ?)
			 ON CONFLICT(email, ip) DO UPDATE SET
			   attempts = CASE WHEN window_start < ? THEN 1 ELSE attempts + 1 END,
			   window_start = CASE WHEN window_start < ? THEN ? ELSE window_start END`
		)
		.bind(email, ip, now, cutoff, cutoff, now)
		.run();
}

// Menghapus hitungan setelah login berhasil.
export async function clearAttempts(db: Db, email: string, ip: string): Promise<void> {
	await db.delete(loginAttempt).where(and(eq(loginAttempt.email, email), eq(loginAttempt.ip, ip)));
}
