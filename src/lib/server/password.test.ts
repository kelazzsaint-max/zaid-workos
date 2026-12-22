import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '#lib/server/password.ts';

describe('hash password', () => {
	it('tidak menyimpan password asli di dalam hasil hash', async () => {
		const result = await hashPassword('demo12345');

		expect(result).not.toContain('demo12345');
		expect(result.startsWith('pbkdf2-sha256$100000$')).toBe(true);
	});

	it('menerima password yang benar', async () => {
		const result = await hashPassword('demo12345');

		expect(await verifyPassword('demo12345', result)).toBe(true);
	});

	it('menolak password yang salah', async () => {
		const result = await hashPassword('demo12345');

		expect(await verifyPassword('wrong', result)).toBe(false);
	});

	it('menghasilkan hash berbeda untuk password yang sama karena salt acak', async () => {
		const first = await hashPassword('demo12345');
		const second = await hashPassword('demo12345');

		expect(first).not.toBe(second);
	});

	it('menolak format hash yang rusak', async () => {
		expect(await verifyPassword('demo12345', 'not-a-hash')).toBe(false);
	});
});
