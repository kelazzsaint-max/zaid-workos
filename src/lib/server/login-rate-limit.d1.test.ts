import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { loginAttempt } from './db/schema.ts';
import { incrementAttempt, clearAttempts } from './login-rate-limit.ts';

const db = getDb(env.DB);

beforeEach(async () => {
	await db.delete(loginAttempt);
});

describe('pembatasan percobaan login', () => {
	it('percobaan ke-6 ditolak', async () => {
		for (let i = 0; i < 5; i++) {
			await incrementAttempt(env.DB, 'a@x.com', '1.1.1.1');
		}
		const sixth = await incrementAttempt(env.DB, 'a@x.com', '1.1.1.1');
		expect(sixth).toBe(6);
	});

	it('dari 30 percobaan serentak hanya 5 yang diizinkan', async () => {
		const results = await Promise.all(
			Array.from({ length: 30 }, () => incrementAttempt(env.DB, 'b@x.com', '2.2.2.2'))
		);
		const allowed = results.filter((n) => n <= 5).length;
		expect(allowed).toBe(5);
	});

	it('terbuka lagi setelah 15 menit', async () => {
		// simulasi dengan window_start lama
		await db.insert(loginAttempt).values({
			email: 'c@x.com',
			ip: '3.3.3.3',
			attempts: 5,
			windowStart: new Date(Date.now() - 16 * 60 * 1000).toISOString()
		});
		const next = await incrementAttempt(env.DB, 'c@x.com', '3.3.3.3');
		expect(next).toBe(1);
	});

	it('hitungan hilang setelah berhasil', async () => {
		await incrementAttempt(env.DB, 'd@x.com', '4.4.4.4');
		await clearAttempts(db, 'd@x.com', '4.4.4.4');
		const rows = await db.select().from(loginAttempt);
		expect(rows).toHaveLength(0);
	});

	it('email atau IP lain tidak ikut terkunci', async () => {
		for (let i = 0; i < 5; i++) {
			await incrementAttempt(env.DB, 'e@x.com', '5.5.5.5');
		}
		const otherEmail = await incrementAttempt(env.DB, 'f@x.com', '5.5.5.5');
		const otherIp = await incrementAttempt(env.DB, 'e@x.com', '6.6.6.6');
		expect(otherEmail).toBe(1);
		expect(otherIp).toBe(1);
	});
});
