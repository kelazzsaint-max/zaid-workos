import { error } from '@sveltejs/kit';
import type { PageServerLoad, PageServerLoadEvent } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { getProject } from '#lib/server/projects.ts';

// Detail proyek hanya dimuat jika pengguna berhak mengaksesnya.
export const load: PageServerLoad = async (event: PageServerLoadEvent) => {
	const { locals, params } = event;
	if (!locals.user) return error(401, 'Unauthorized');

	const project = await getProject(getDb(env.DB), locals.user, Number(params.id));
	if (!project) return error(404, 'Project not found');

	return { project };
};
