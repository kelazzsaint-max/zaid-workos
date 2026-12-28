import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { signIn } from '#lib/server/auth.ts';
import { createSession, SESSION_TTL_MS } from '#lib/server/session.ts';
import { isLocked, recordFailure, clearAttempts } from '#lib/server/login-rate-limit.ts';

// POST /api/auth/login: memeriksa email dan password, membuat sesi, dan menitipkan cookie sesi.
export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	const body = (await request.json().catch(() => ({}))) as { email?: unknown; password?: unknown };

	if (typeof body.email !== 'string' || typeof body.password !== 'string') {
		return json({ message: 'email and password are required' }, { status: 400 });
	}

	const email = body.email.trim().toLowerCase();
	const ip = getClientAddress();
	const db = getDb(env.DB);

	if (await isLocked(db, email, ip)) {
		return json({ message: 'Too many login attempts. Try again later.' }, { status: 429 });
	}

	const account = await signIn(db, body.email, body.password);

	if (!account) {
		await recordFailure(env.DB, email, ip);
		return json({ message: 'Invalid email or password' }, { status: 401 });
	}

	await clearAttempts(db, email, ip);

	const token = await createSession(db, account.id);
	cookies.set('session', token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: SESSION_TTL_MS / 1000
	});

	return json(account);
};
