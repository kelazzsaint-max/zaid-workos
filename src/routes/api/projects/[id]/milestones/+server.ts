import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { createMilestone, listMilestones } from '#lib/server/milestone.ts';

export async function GET({ params, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const hasil = await listMilestones(getDb(env.DB), locals.user, Number(params.id));
	if (hasil === null) {
		return json({ message: 'Project not found' }, { status: 404 });
	}

	return json(hasil);
}

export async function POST({ params, request, locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { title?: unknown; dueDate?: unknown };
	const hasil = await createMilestone(env.DB, locals.user, Number(params.id), body);

	return json(hasil.body, { status: hasil.status });
}
