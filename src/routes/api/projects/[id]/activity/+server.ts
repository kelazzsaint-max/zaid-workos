import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { readLog } from '#lib/server/tasks.ts';

// GET /api/projects/:id/activity: audit log proyek (hanya Admin atau PM).
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const result = await readLog(getDb(env.DB), locals.user, Number(params.id));
	return json(result.body, { status: result.status });
};
