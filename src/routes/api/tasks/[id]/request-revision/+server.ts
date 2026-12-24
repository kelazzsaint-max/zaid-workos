import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { decide } from '#lib/server/review.ts';

// POST /api/tasks/:id/request-revision: klien meminta revisi dengan alasan wajib.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as {
		version?: unknown;
		reason?: unknown;
	};
	const reasonText = typeof body.reason === 'string' ? body.reason : null;
	const result = await decide(
		env.DB,
		locals.user,
		Number(params.id),
		'Revision',
		body.version,
		reasonText
	);

	return json(result.body, { status: result.status });
};
