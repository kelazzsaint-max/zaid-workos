import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { ambilTugas } from '#lib/server/tasks.ts';
import { ubahTugas } from '#lib/server/update-task.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const t = await ambilTugas(getDb(env.DB), locals.user, Number(params.id));
	if (!t) {
		return json({ pesan: 'Task tidak ditemukan' }, { status: 404 });
	}

	return json(t);
}

export async function PATCH({ params, request, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
	const hasil = await ubahTugas(env.DB, locals.user, Number(params.id), body);

	return json(hasil.body, { status: hasil.status });
}
