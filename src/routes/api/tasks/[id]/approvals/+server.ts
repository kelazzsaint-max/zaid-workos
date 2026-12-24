import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { decisionHistory } from '#lib/server/tasks.ts';

// GET /api/tasks/:id/approvals: riwayat keputusan klien untuk task.
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const result = await decisionHistory(getDb(env.DB), locals.user, Number(params.id));
	if (result === null) {
		return json({ message: 'Task not found' }, { status: 404 });
	}

	return json(result);
};
