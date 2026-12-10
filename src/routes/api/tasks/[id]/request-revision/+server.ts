import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { putuskan } from '#lib/server/review-db.ts';

export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ pesan: 'Belum login' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as {
		version?: unknown;
		reason?: unknown;
	};
	const alasan = typeof body.reason === 'string' ? body.reason : null;
	const hasil = await putuskan(
		env.DB,
		locals.user,
		Number(params.id),
		'Revision',
		body.version,
		alasan
	);

	return json(hasil.body, { status: hasil.status });
}
