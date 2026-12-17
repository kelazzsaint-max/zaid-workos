import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { createProject, listProjects } from '#lib/server/projects.ts';

export async function GET({ locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	return json(await listProjects(getDb(env.DB), locals.user));
}

export async function POST({ request, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as {
		name?: unknown;
		clientId?: unknown;
		deadline?: unknown;
	};
	const hasil = await createProject(env.DB, locals.user, body);

	return json(hasil.body, { status: hasil.status });
}
