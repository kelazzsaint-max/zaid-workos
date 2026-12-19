import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { decisionHistory } from '#lib/server/tasks.ts';

// GET /api/tasks/:id/approvals: riwayat keputusan klien untuk task.
export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const hasil = await decisionHistory(getDb(env.DB), locals.user, Number(params.id));
	if (hasil === null) {
		return json({ message: 'Task not found' }, { status: 404 });
	}

	return json(hasil);
}
