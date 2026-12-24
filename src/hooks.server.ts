import { env } from 'cloudflare:workers';
import type { Handle } from '@sveltejs/kit/hooks';
import { getDb } from '#lib/server/db/index.ts';
import { getUserFromSession } from '#lib/server/session.ts';

// Dijalankan di setiap permintaan: membaca cookie sesi dan mengisi locals.user, atau null kalau belum login.
export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get('session');
	event.locals.user = token ? await getUserFromSession(getDb(env.DB), token) : null;

	return resolve(event);
};
