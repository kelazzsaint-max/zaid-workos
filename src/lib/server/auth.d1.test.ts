import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, session, user } from './db/schema.ts';
import { signIn } from './auth.ts';
import { hashPassword } from './password.ts';

const db = getDb(env.DB);

beforeEach(async () => {
	await db.delete(session);
	await db.delete(user);
	await db.delete(client);

	await db.insert(user).values({
		id: 1,
		name: 'Budi',
		email: 'budi@x.com',
		passwordHash: await hashPassword('latihan123'),
		role: 'Developer'
	});
});

describe('masuk (login dari database)', () => {
	it('email dan password benar mengembalikan data pengguna tanpa password', async () => {
		const hasil = await signIn(db, 'budi@x.com', 'latihan123');

		expect(hasil).toEqual({ id: 1, name: 'Budi', role: 'Developer', clientId: null });
	});

	it('password salah ditolak', async () => {
		expect(await signIn(db, 'budi@x.com', 'salah')).toBeNull();
	});

	it('email yang tidak terdaftar ditolak', async () => {
		expect(await signIn(db, 'tidak-ada@x.com', 'latihan123')).toBeNull();
	});
});
