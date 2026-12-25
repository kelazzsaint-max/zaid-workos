import { error } from '@sveltejs/kit';
import type { PageServerLoad, PageServerLoadEvent } from './$types';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { getTask, decisionHistory, readTaskActivity } from '#lib/server/tasks.ts';
import { listComments } from '#lib/server/comments.ts';

// Detail task hanya dimuat jika pengguna berhak mengaksesnya.
export const load: PageServerLoad = async (event: PageServerLoadEvent) => {
	const { locals, params } = event;
	if (!locals.user) return error(401, 'Unauthorized');

	const db = getDb(env.DB);
	const taskId = Number(params.id);
	const task = await getTask(db, locals.user, taskId);
	if (!task) return error(404, 'Task not found');

	const comments = await listComments(db, locals.user, taskId);
	const approvals = await decisionHistory(db, locals.user, taskId);
	const activity = await readTaskActivity(db, locals.user, taskId);

	return {
		task,
		comments: comments ?? [],
		approvals: approvals ?? [],
		activity: activity.status === 200 ? activity.body : []
	};
};
