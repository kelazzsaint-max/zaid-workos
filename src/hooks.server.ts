import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { penggunaDariSesi } from '#lib/server/session.ts';

export async function handle({ event, resolve }) {
	const token = event.cookies.get('sesi');
	event.locals.user = token ? await penggunaDariSesi(getDb(env.DB), token) : null;

	return resolve(event);
}
