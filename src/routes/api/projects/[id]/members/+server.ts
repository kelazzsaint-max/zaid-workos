import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { addMember } from '#lib/server/projects.ts';

// POST /api/projects/:id/members: menambah anggota proyek.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { userId?: unknown };
	const result = await addMember(env.DB, locals.user, Number(params.id), body.userId);

	return json(result.body, { status: result.status });
};
