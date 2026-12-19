import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from './db/index.ts';
import { client, session, user } from './db/schema.ts';
import { createSession, deleteSession, getUserFromSession } from './session.ts';

const db = getDb(env.DB);

beforeEach(async () => {
	await db.delete(session);
	await db.delete(user);
	await db.delete(client);

	await db.insert(client).values({ id: 1, name: 'Client One' });
	await db.insert(user).values({
		id: 1,
		name: 'Budi',
		email: 'budi@x.com',
		passwordHash: 'x',
		role: 'Developer'
	});
});

describe('sesi login (database)', () => {
	it('sesi yang baru dibuat mengembalikan penggunanya', async () => {
		const token = await createSession(db, 1);
		const pengguna = await getUserFromSession(db, token);

		expect(pengguna).toEqual({ id: 1, name: 'Budi', role: 'Developer', clientId: null });
	});

	it('kode yang tidak dikenal ditolak', async () => {
		expect(await getUserFromSession(db, 'fake-token')).toBeNull();
	});

	it('sesi yang sudah kedaluwarsa ditolak', async () => {
		await db.insert(session).values({
			id: 'old-session',
			userId: 1,
			createdAt: '2020-01-01T00:00:00.000Z',
			expiresAt: '2020-01-08T00:00:00.000Z'
		});

		expect(await getUserFromSession(db, 'old-session')).toBeNull();
	});

	it('sesi yang dihapus tidak berlaku lagi', async () => {
		const token = await createSession(db, 1);
		await deleteSession(db, token);

		expect(await getUserFromSession(db, token)).toBeNull();
	});
});
