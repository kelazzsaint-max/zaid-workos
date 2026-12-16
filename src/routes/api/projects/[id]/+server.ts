import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { ambilProyek } from '#lib/server/projects.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const p = await ambilProyek(getDb(env.DB), locals.user, Number(params.id));
	if (!p) {
		return json({ pesan: 'Proyek tidak ditemukan' }, { status: 404 });
	}

	return json(p);
}
