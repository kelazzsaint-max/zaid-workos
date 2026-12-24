import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listTasks } from '#lib/server/tasks.ts';

// GET /api/tasks: daftar task dari proyek yang boleh dilihat.
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	return json(await listTasks(getDb(env.DB), locals.user));
};
