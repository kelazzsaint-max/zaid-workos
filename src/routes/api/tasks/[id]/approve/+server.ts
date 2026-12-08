import { json } from '@sveltejs/kit';
import { putuskan } from '#lib/review.ts';

export async function POST({ params, request, locals }) {
	const body = (await request.json().catch(() => ({}))) as { version?: unknown };
	const hasil = putuskan(locals.user, Number(params.id), 'Approved', body.version, null);

	return json(hasil.body, { status: hasil.status });
}
