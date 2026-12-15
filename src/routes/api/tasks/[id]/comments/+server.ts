import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { daftarKomentar, tulisKomentar } from '#lib/server/komentar.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const hasil = await daftarKomentar(getDb(env.DB), locals.user, Number(params.id));
	if (hasil === null) {
		return json({ pesan: 'Task tidak ditemukan' }, { status: 404 });
	}

	return json(hasil);
}

export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { body?: unknown };
	const hasil = await tulisKomentar(getDb(env.DB), locals.user, Number(params.id), body.body);

	return json(hasil.body, { status: hasil.status });
}
