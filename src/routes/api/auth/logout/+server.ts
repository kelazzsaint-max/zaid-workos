import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { deleteSession } from '#lib/server/session.ts';

export async function POST({ cookies, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const token = cookies.get('sesi');
	if (token) await deleteSession(getDb(env.DB), token);
	cookies.delete('sesi', { path: '/' });

	return json({ pesan: 'Berhasil keluar' });
}
