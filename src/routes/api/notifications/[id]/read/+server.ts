import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { markAsRead } from '#lib/server/notifications.ts';

// PATCH /api/notifications/:id/read: menandai notifikasi sebagai dibaca.
export const PATCH: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const result = await markAsRead(getDb(env.DB), locals.user.id, Number(params.id));
	return json(result.body, { status: result.status });
};
