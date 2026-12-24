import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listNotifications } from '#lib/server/notifications.ts';

// GET /api/notifications: notifikasi milik pengguna yang sedang login.
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	return json(await listNotifications(getDb(env.DB), locals.user.id));
};
