import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { decide } from '#lib/server/review.ts';

// POST /api/tasks/:id/approve: klien menyetujui task yang sedang In Review.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { version?: unknown };
	const result = await decide(
		env.DB,
		locals.user,
		Number(params.id),
		'Approved',
		body.version,
		null
	);

	return json(result.body, { status: result.status });
};
