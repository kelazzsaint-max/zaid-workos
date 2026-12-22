import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { createMilestone, listMilestones } from '#lib/server/milestone.ts';

// GET /api/projects/:id/milestones: daftar milestone beserta progresnya.
export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const result = await listMilestones(getDb(env.DB), locals.user, Number(params.id));
	if (result === null) {
		return json({ message: 'Project not found' }, { status: 404 });
	}

	return json(result);
}

// POST /api/projects/:id/milestones: membuat milestone baru.
export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { title?: unknown; dueDate?: unknown };
	const result = await createMilestone(env.DB, locals.user, Number(params.id), body);

	return json(result.body, { status: result.status });
}
