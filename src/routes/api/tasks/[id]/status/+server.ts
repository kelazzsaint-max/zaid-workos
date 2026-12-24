import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { changeStatus } from '#lib/server/change-status.ts';

// PATCH /api/tasks/:id/status: memindahkan status task sesuai alur.
export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as {
		toStatus?: unknown;
		version?: unknown;
	};

	const result = await changeStatus(
		env.DB,
		locals.user,
		Number(params.id),
		String(body.toStatus),
		body.version
	);

	return json(result.body, { status: result.status });
};
