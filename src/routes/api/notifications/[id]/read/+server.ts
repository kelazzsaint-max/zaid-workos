import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { tandaiDibaca } from '#lib/server/notifications.ts';

export async function PATCH({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const hasil = await tandaiDibaca(getDb(env.DB), locals.user.id, Number(params.id));
	return json(hasil.body, { status: hasil.status });
}
