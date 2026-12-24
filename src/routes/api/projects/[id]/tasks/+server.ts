import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { createTask } from '#lib/server/create-task.ts';

// POST /api/projects/:id/tasks: membuat task baru di proyek.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
	const result = await createTask(env.DB, locals.user, Number(params.id), body);

	return json(result.body, { status: result.status });
};
