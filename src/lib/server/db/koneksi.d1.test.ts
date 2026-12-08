import { env } from 'cloudflare:workers';
import { describe, it, expect } from 'vitest';

describe('D1 di lingkungan tes', () => {
	it('tabel task tersedia dari migrasi', async () => {
		const hasil = await env.DB.prepare(
			"SELECT name FROM sqlite_master WHERE type='table' AND name='task'"
		).all();

		expect(hasil.results.length).toBe(1);
	});
});
