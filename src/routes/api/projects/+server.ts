import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { createProject, listProjects } from '#lib/server/projects.ts';

// GET /api/projects: daftar proyek yang boleh dilihat pengguna.
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	return json(await listProjects(getDb(env.DB), locals.user));
};

// POST /api/projects: membuat proyek baru (Admin atau PM).
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as {
		name?: unknown;
		clientId?: unknown;
		deadline?: unknown;
	};
	const result = await createProject(env.DB, locals.user, body);

	return json(result.body, { status: result.status });
};
