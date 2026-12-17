import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listNotifications } from '#lib/server/notifications.ts';

export async function GET({ locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	return json(await listNotifications(getDb(env.DB), locals.user.id));
}
