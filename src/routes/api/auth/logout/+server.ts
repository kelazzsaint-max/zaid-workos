import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { deleteSession } from '#lib/server/session.ts';

// POST /api/auth/logout: menghapus sesi di database dan cookie-nya.
export const POST: RequestHandler = async ({ cookies, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const token = cookies.get('session');
	if (token) await deleteSession(getDb(env.DB), token);
	cookies.delete('session', { path: '/' });

	return json({ message: 'Logged out' });
};
