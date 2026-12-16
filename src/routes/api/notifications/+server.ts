import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { daftarNotifikasi } from '#lib/server/notifications.ts';

export async function GET({ locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	return json(await daftarNotifikasi(getDb(env.DB), locals.user.id));
}
