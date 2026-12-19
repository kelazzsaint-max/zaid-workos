import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { signIn } from '#lib/server/auth.ts';
import { createSession } from '#lib/server/session.ts';

// POST /api/auth/login: memeriksa email dan password, membuat sesi, dan menitipkan cookie sesi.
export async function POST({ request, cookies }) {
	const body = (await request.json().catch(() => ({}))) as { email?: unknown; password?: unknown };

	if (typeof body.email !== 'string' || typeof body.password !== 'string') {
		return json({ message: 'email and password are required' }, { status: 400 });
	}

	const db = getDb(env.DB);
	const pengguna = await signIn(db, body.email, body.password);

	if (!pengguna) {
		return json({ message: 'Invalid email or password' }, { status: 401 });
	}

	const token = await createSession(db, pengguna.id);
	cookies.set('session', token, { path: '/', httpOnly: true, sameSite: 'lax' });

	return json(pengguna);
}
