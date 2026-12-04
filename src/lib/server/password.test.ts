import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '#lib/server/password.ts';

describe('hash password', () => {
	it('tidak menyimpan password asli di dalam hasil hash', async () => {
		const hasil = await hashPassword('latihan123');

		expect(hasil).not.toContain('latihan123');
		expect(hasil.startsWith('pbkdf2-sha256$100000$')).toBe(true);
	});

	it('menerima password yang benar', async () => {
		const hasil = await hashPassword('latihan123');

		expect(await verifyPassword('latihan123', hasil)).toBe(true);
	});

	it('menolak password yang salah', async () => {
		const hasil = await hashPassword('latihan123');

		expect(await verifyPassword('salah', hasil)).toBe(false);
	});

	it('menghasilkan hash berbeda untuk password yang sama karena salt acak', async () => {
		const satu = await hashPassword('latihan123');
		const dua = await hashPassword('latihan123');

		expect(satu).not.toBe(dua);
	});

	it('menolak format hash yang rusak', async () => {
		expect(await verifyPassword('latihan123', 'bukan-hash')).toBe(false);
	});
});
