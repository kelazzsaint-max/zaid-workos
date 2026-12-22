import { asc, inArray } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { project, task } from './db/schema.ts';
import { allowedProjectIds } from './tasks.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

type ProjectSummary = {
	id: number;
	name: string;
	deadline: string;
	taskCount: number;
	approvedCount: number;
	percentComplete: number;
};

type TaskSummary = {
	id: number;
	title: string;
	projectId: number;
	status: string;
	assigneeId: number | null;
	dueDate: string | null;
};

type DashboardResult = {
	projects: ProjectSummary[];
	lateTasks: TaskSummary[];
	activeTasks: TaskSummary[];
};

const ACTIVE_STATUSES: string[] = ['In Progress', 'In Review', 'Revision'];

// Ringkasan dashboard: progres proyek, task terlambat, dan pekerjaan aktif dari proyek yang boleh dilihat pengguna.
export async function dashboard(db: Db, user: AppUser, today: string): Promise<DashboardResult> {
	const ids = await allowedProjectIds(db, user);
	if (ids.length === 0) return { projects: [], lateTasks: [], activeTasks: [] };

	const listProjects = await db
		.select()
		.from(project)
		.where(inArray(project.id, ids))
		.orderBy(asc(project.id));
	const allTasks = await db
		.select()
		.from(task)
		.where(inArray(task.projectId, ids))
		.orderBy(asc(task.id));

	const projects = listProjects.map((p) => {
		const owned = allTasks.filter((t) => t.projectId === p.id);
		const approvedTotal = owned.filter((t) => t.status === 'Approved').length;

		return {
			id: p.id,
			name: p.name,
			deadline: p.deadline,
			taskCount: owned.length,
			approvedCount: approvedTotal,
			percentComplete: owned.length === 0 ? 0 : Math.round((approvedTotal / owned.length) * 100)
		};
	});

	const summarize = (t: (typeof allTasks)[number]): TaskSummary => ({
		id: t.id,
		title: t.title,
		projectId: t.projectId,
		status: t.status,
		assigneeId: t.assigneeId,
		dueDate: t.dueDate
	});

	const lateTasks = allTasks
		.filter((t) => t.dueDate !== null && t.dueDate < today && t.status !== 'Approved')
		.map(summarize);
	const activeTasks = allTasks.filter((t) => ACTIVE_STATUSES.includes(t.status)).map(summarize);

	return { projects, lateTasks, activeTasks };
}
