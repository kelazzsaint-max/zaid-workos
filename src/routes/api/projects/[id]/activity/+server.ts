import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { readLog } from '#lib/server/tasks.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const hasil = await readLog(getDb(env.DB), locals.user, Number(params.id));
	return json(hasil.body, { status: hasil.status });
}
