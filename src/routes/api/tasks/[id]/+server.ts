import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { getTask } from '#lib/server/tasks.ts';
import { updateTask } from '#lib/server/update-task.ts';

// GET /api/tasks/:id: detail satu task.
export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const t = await getTask(getDb(env.DB), locals.user, Number(params.id));
	if (!t) {
		return json({ message: 'Task not found' }, { status: 404 });
	}

	return json(t);
}

// PATCH /api/tasks/:id: mengubah isi task (bukan status).
export async function PATCH({ params, request, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
	const result = await updateTask(env.DB, locals.user, Number(params.id), body);

	return json(result.body, { status: result.status });
}
