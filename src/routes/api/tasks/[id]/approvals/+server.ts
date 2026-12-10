import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { riwayatKeputusan } from '#lib/server/tugas.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const hasil = await riwayatKeputusan(getDb(env.DB), locals.user, Number(params.id));
	if (hasil === null) {
		return json({ pesan: 'Task tidak ditemukan' }, { status: 404 });
	}

	return json(hasil);
}
