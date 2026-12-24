import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { getProject } from '#lib/server/projects.ts';

// GET /api/projects/:id: detail satu proyek.
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const p = await getProject(getDb(env.DB), locals.user, Number(params.id));
	if (!p) {
		return json({ message: 'Project not found' }, { status: 404 });
	}

	return json(p);
};
