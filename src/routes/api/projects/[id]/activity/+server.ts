import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { readLog } from '#lib/server/tasks.ts';

// GET /api/projects/:id/activity: audit log proyek (hanya Admin atau PM).
export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const hasil = await readLog(getDb(env.DB), locals.user, Number(params.id));
	return json(hasil.body, { status: hasil.status });
}
