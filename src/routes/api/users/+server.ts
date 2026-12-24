import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listUsers } from '#lib/server/projects.ts';

// GET /api/users: daftar pengguna PM dan Developer untuk Admin atau PM.
export const GET: RequestHandler = async ({ locals }) => {
	const result = await listUsers(getDb(env.DB), locals.user);
	return json(result.body, { status: result.status });
};
