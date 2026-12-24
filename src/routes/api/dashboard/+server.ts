import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { dashboard } from '#lib/server/dashboard.ts';

// GET /api/dashboard: progres proyek, task terlambat, dan pekerjaan aktif.
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const today = new Date().toISOString().slice(0, 10);
	return json(await dashboard(getDb(env.DB), locals.user, today));
};
