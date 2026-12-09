import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { bacaLog } from '#lib/server/tugas.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const hasil = await bacaLog(getDb(env.DB), locals.user, Number(params.id));
	return json(hasil.body, { status: hasil.status });
}
