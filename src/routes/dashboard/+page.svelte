<script lang="ts">
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';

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
		projectName: string;
		status: string;
		assigneeId: number | null;
		assigneeName: string | null;
		dueDate: string | null;
	};

	type DashboardResponse = {
		projects: ProjectSummary[];
		lateTasks: TaskSummary[];
		activeTasks: TaskSummary[];
	};

	let { data }: PageProps = $props();
	void untrack(() => data);

	let dashboard = $state<DashboardResponse | null>(null);
	let isLoading = $state(true);
	let errorMessage = $state('');

	function isProjectSummaryList(value: unknown): value is ProjectSummary[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'name' in item &&
					'deadline' in item &&
					'taskCount' in item &&
					'approvedCount' in item &&
					'percentComplete' in item &&
					typeof item.id === 'number' &&
					typeof item.name === 'string' &&
					typeof item.deadline === 'string' &&
					typeof item.taskCount === 'number' &&
					typeof item.approvedCount === 'number' &&
					typeof item.percentComplete === 'number'
			)
		);
	}

	function isTaskSummaryList(value: unknown): value is TaskSummary[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'title' in item &&
					'projectId' in item &&
					'projectName' in item &&
					'status' in item &&
					'assigneeId' in item &&
					'assigneeName' in item &&
					'dueDate' in item &&
					typeof item.id === 'number' &&
					typeof item.title === 'string' &&
					typeof item.projectId === 'number' &&
					typeof item.projectName === 'string' &&
					typeof item.status === 'string' &&
					(typeof item.assigneeId === 'number' || item.assigneeId === null) &&
					(typeof item.assigneeName === 'string' || item.assigneeName === null) &&
					(typeof item.dueDate === 'string' || item.dueDate === null)
			)
		);
	}

	function isDashboardResponse(value: unknown): value is DashboardResponse {
		return (
			typeof value === 'object' &&
			value !== null &&
			'projects' in value &&
			'lateTasks' in value &&
			'activeTasks' in value &&
			isProjectSummaryList(value.projects) &&
			isTaskSummaryList(value.lateTasks) &&
			isTaskSummaryList(value.activeTasks)
		);
	}

	async function loadDashboard() {
		isLoading = true;
		errorMessage = '';

		try {
			const response = await fetch('/api/dashboard');
			if (!response.ok) {
				const body: unknown = await response.json().catch(() => ({}));
				const message =
					typeof body === 'object' &&
					body !== null &&
					'message' in body &&
					typeof body.message === 'string'
						? body.message
						: 'Unable to load dashboard';
				throw new Error(message);
			}

			const value: unknown = await response.json();
			if (!isDashboardResponse(value)) throw new Error('Unable to read dashboard data');
			dashboard = value;
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Unable to load dashboard';
		} finally {
			isLoading = false;
		}
	}

	$effect(() => {
		void loadDashboard();
	});
</script>

<svelte:head>
	<title>Dashboard | Khawarizmi WorkOS</title>
</svelte:head>

<main class="dashboard-page">
	<h1>Dashboard</h1>

	{#if isLoading}
		<p class="loading" role="status">Loading dashboard...</p>
	{:else if errorMessage}
		<p class="error" role="alert">{errorMessage}</p>
	{:else if dashboard}
		<section class="dashboard-section" aria-labelledby="project-progress-title">
			<h2 id="project-progress-title">Project progress</h2>
			{#if dashboard.projects.length === 0}
				<p class="empty-state">No projects yet</p>
			{:else}
				<div class="project-grid">
					{#each dashboard.projects as project (project.id)}
						<a class="project-card" href={resolve('/projects/[id]', { id: String(project.id) })}>
							<h3>{project.name}</h3>
							<dl>
								<div>
									<dt>Deadline</dt>
									<dd>{project.deadline}</dd>
								</div>
							</dl>
							<div class="progress-row">
								<span>{project.approvedCount} of {project.taskCount} tasks approved</span>
								<span>{project.percentComplete}%</span>
							</div>
							<div
								class="progress-track"
								role="progressbar"
								aria-label={`${project.name} progress`}
								aria-valuemin="0"
								aria-valuemax="100"
								aria-valuenow={project.percentComplete}
							>
								<div class="progress-fill" style={`width: ${project.percentComplete}%`}></div>
							</div>
						</a>
					{/each}
				</div>
			{/if}
		</section>

		<div class="dashboard-columns">
			<section class="dashboard-section" aria-labelledby="late-tasks-title">
				<h2 id="late-tasks-title">Late tasks</h2>
				{#if dashboard.lateTasks.length === 0}
					<p class="empty-state">No late tasks</p>
				{:else}
					<div class="task-list">
						{#each dashboard.lateTasks as task (task.id)}
							<a class="task-card" href={resolve('/tasks/[id]', { id: String(task.id) })}>
								<h3>{task.title}</h3>
								<p><span>Project</span> {task.projectName}</p>
								<p><span>Status</span> {task.status}</p>
								<p><span>Assignee</span> {task.assigneeName ?? 'Unassigned'}</p>
								<p><span>Due</span> {task.dueDate ?? 'No due date'}</p>
							</a>
						{/each}
					</div>
				{/if}
			</section>

			<section class="dashboard-section" aria-labelledby="active-work-title">
				<h2 id="active-work-title">Active work</h2>
				{#if dashboard.activeTasks.length === 0}
					<p class="empty-state">No active work</p>
				{:else}
					<div class="task-list">
						{#each dashboard.activeTasks as task (task.id)}
							<a class="task-card" href={resolve('/tasks/[id]', { id: String(task.id) })}>
								<h3>{task.title}</h3>
								<p><span>Project</span> {task.projectName}</p>
								<p><span>Status</span> {task.status}</p>
								<p><span>Assignee</span> {task.assigneeName ?? 'Unassigned'}</p>
								<p><span>Due</span> {task.dueDate ?? 'No due date'}</p>
							</a>
						{/each}
					</div>
				{/if}
			</section>
		</div>
	{/if}
</main>

<style>
	.dashboard-page {
		width: min(1120px, 100%);
		margin: 0 auto;
		padding: var(--space-4) var(--space-3);
	}

	h1,
	h2,
	h3,
	p {
		margin-top: 0;
	}

	h1 {
		margin: 0 0 var(--space-3);
		font-size: 28px;
	}

	h2 {
		margin: 0 0 var(--space-2);
		font-size: 20px;
	}

	h3 {
		margin: 0 0 var(--space-2);
		font-size: 16px;
	}

	.dashboard-section {
		margin-bottom: var(--space-3);
	}

	.project-grid,
	.task-list {
		display: grid;
		gap: var(--space-2);
	}

	.project-grid {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.dashboard-columns {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-3);
	}

	.project-card,
	.task-card,
	.empty-state {
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.project-card,
	.task-card {
		color: inherit;
		text-decoration: none;
	}

	.project-card {
		padding: var(--space-3);
	}

	.project-card:hover,
	.task-card:hover {
		border-color: var(--color-accent);
	}

	dl {
		margin: 0 0 var(--space-2);
	}

	dl div {
		display: grid;
		gap: 4px;
	}

	dt {
		color: var(--color-secondary);
		font-size: 14px;
	}

	dd {
		margin: 0;
		font-weight: 600;
	}

	.progress-row {
		display: flex;
		margin-bottom: var(--space-1);
		align-items: center;
		justify-content: space-between;
		gap: var(--space-1);
		color: var(--color-secondary);
		font-size: 14px;
	}

	.progress-track {
		height: 8px;
		overflow: hidden;
		background: var(--color-border);
		border-radius: var(--radius);
	}

	.progress-fill {
		height: 100%;
		background: var(--color-accent);
		border-radius: var(--radius);
	}

	.task-card {
		display: grid;
		gap: 4px;
		padding: var(--space-2);
	}

	.task-card p {
		margin: 0;
		color: var(--color-secondary);
		font-size: 14px;
	}

	.task-card p span {
		color: var(--color-text);
		font-weight: 600;
	}

	.empty-state {
		margin: 0;
		padding: var(--space-3);
		color: var(--color-secondary);
		text-align: center;
	}

	.loading,
	.error {
		margin: 0;
		padding: var(--space-2);
		border-radius: var(--radius);
	}

	.loading {
		color: var(--color-secondary);
	}

	.error {
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
	}

	@media (max-width: 800px) {
		.project-grid,
		.dashboard-columns {
			grid-template-columns: 1fr;
		}
	}
</style>
