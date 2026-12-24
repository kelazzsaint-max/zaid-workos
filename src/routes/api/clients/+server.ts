import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { listClients } from '#lib/server/projects.ts';

// GET /api/clients: daftar klien untuk Admin atau PM.
export const GET: RequestHandler = async ({ locals }) => {
	const result = await listClients(getDb(env.DB), locals.user);
	return json(result.body, { status: result.status });
};
