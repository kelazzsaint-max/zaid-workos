import { describe, it, expect } from 'vitest';
import { users } from '#lib/users.ts';
import { GET } from '../routes/api/tasks/+server';

function daftar(user: any) {
	return GET({ locals: { user } } as any);
}

describe('GET /api/tasks (tantangan A1)', () => {
	it('menolak permintaan tanpa login', async () => {
		const res = await daftar(null);

		expect(res.status).toBe(401);
	});

	it('Client2 hanya melihat task proyek klien-nya', async () => {
		const res = await daftar(users[4]);
		const data = (await res.json()) as { projectId: number }[];

		expect(data.length).toBeGreaterThan(0);
		expect(data.every((t: any) => t.projectId === 2)).toBe(true);
	});

	it('Budi hanya melihat task proyek yang ia ikuti', async () => {
		const res = await daftar(users[2]);
		const data = (await res.json()) as { projectId: number }[];

		expect(data.length).toBeGreaterThan(0);
		expect(data.every((t: any) => t.projectId === 1)).toBe(true);
	});
});
