import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { decide } from '#lib/server/review.ts';

// POST /api/tasks/:id/request-revision: klien meminta revisi dengan alasan wajib.
export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as {
		version?: unknown;
		reason?: unknown;
	};
	const alasan = typeof body.reason === 'string' ? body.reason : null;
	const hasil = await decide(
		env.DB,
		locals.user,
		Number(params.id),
		'Revision',
		body.version,
		alasan
	);

	return json(hasil.body, { status: hasil.status });
}
