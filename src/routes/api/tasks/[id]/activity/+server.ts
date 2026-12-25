import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { readTaskActivity } from '#lib/server/tasks.ts';

// GET /api/tasks/:id/activity: riwayat perubahan hanya untuk task yang boleh diakses.
export const GET: RequestHandler = async ({ params, locals }) => {
	const result = await readTaskActivity(getDb(env.DB), locals.user, Number(params.id));
	return json(result.body, { status: result.status });
};
