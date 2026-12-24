import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { signIn } from '#lib/server/auth.ts';
import { createSession, SESSION_TTL_MS } from '#lib/server/session.ts';

// POST /api/auth/login: memeriksa email dan password, membuat sesi, dan menitipkan cookie sesi.
export const POST: RequestHandler = async ({ request, cookies }) => {
	const body = (await request.json().catch(() => ({}))) as { email?: unknown; password?: unknown };

	if (typeof body.email !== 'string' || typeof body.password !== 'string') {
		return json({ message: 'email and password are required' }, { status: 400 });
	}

	const db = getDb(env.DB);
	const account = await signIn(db, body.email, body.password);

	if (!account) {
		return json({ message: 'Invalid email or password' }, { status: 401 });
	}

	const token = await createSession(db, account.id);
	cookies.set('session', token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: SESSION_TTL_MS / 1000
	});

	return json(account);
};
