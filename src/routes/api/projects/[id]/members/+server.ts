import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { addMember, listProjectMembers } from '#lib/server/projects.ts';
import { getDb } from '#lib/server/db/index.ts';

// GET /api/projects/:id/members: daftar anggota proyek untuk Admin atau PM anggota.
export const GET: RequestHandler = async ({ params, locals }) => {
	const result = await listProjectMembers(getDb(env.DB), locals.user, Number(params.id));
	return json(result.body, { status: result.status });
};

// POST /api/projects/:id/members: menambah anggota proyek.
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const body = (await request.json().catch(() => ({}))) as { userId?: unknown };
	const result = await addMember(env.DB, locals.user, Number(params.id), body.userId);

	return json(result.body, { status: result.status });
};
