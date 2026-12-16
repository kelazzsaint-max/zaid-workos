import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { tambahAnggota } from '#lib/server/projects.ts';

export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { userId?: unknown };
	const hasil = await tambahAnggota(env.DB, locals.user, Number(params.id), body.userId);

	return json(hasil.body, { status: hasil.status });
}
