import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { dashboard } from '#lib/server/dashboard.ts';
import { todayInJakarta } from '#lib/server/projects.ts';

// GET /api/dashboard: progres proyek, task terlambat, dan pekerjaan aktif.
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const today = todayInJakarta();
	return json(await dashboard(getDb(env.DB), locals.user, today));
};
