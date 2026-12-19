import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listComments, writeComment } from '#lib/server/comments.ts';

// GET /api/tasks/:id/comments: daftar komentar task.
export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const hasil = await listComments(getDb(env.DB), locals.user, Number(params.id));
	if (hasil === null) {
		return json({ message: 'Task not found' }, { status: 404 });
	}

	return json(hasil);
}

// POST /api/tasks/:id/comments: menulis komentar di task.
export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { body?: unknown };
	const hasil = await writeComment(getDb(env.DB), locals.user, Number(params.id), body.body);

	return json(hasil.body, { status: hasil.status });
}
