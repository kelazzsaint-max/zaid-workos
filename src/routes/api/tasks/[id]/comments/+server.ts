import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listComments, writeComment } from '#lib/server/comments.ts';

// GET /api/tasks/:id/comments: daftar komentar task.
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const result = await listComments(getDb(env.DB), locals.user, Number(params.id));
	if (result === null) {
		return json({ message: 'Task not found' }, { status: 404 });
	}

	return json(result);
};

// POST /api/tasks/:id/comments: menulis komentar di task.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { body?: unknown };
	const result = await writeComment(getDb(env.DB), locals.user, Number(params.id), body.body);

	return json(result.body, { status: result.status });
};
