import { json } from '@sveltejs/kit';
import { putuskan } from '#lib/review.ts';

export async function POST({ params, request, locals }) {
	const body = (await request.json().catch(() => ({}))) as { version?: unknown; reason?: unknown };
	const alasan = typeof body.reason === 'string' ? body.reason : null;
	const hasil = putuskan(locals.user, Number(params.id), 'Revision', body.version, alasan);

	return json(hasil.body, { status: hasil.status });
}
