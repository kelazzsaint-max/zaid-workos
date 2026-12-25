<script lang="ts">
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';

	type Task = {
		id: number;
		projectId: number;
		title: string;
		description: string | null;
		status: string;
		priority: string;
		assigneeId: number | null;
		assigneeName: string | null;
		dueDate: string | null;
		version: number;
	};

	type DashboardProject = {
		id: number;
		taskCount: number;
		approvedCount: number;
		percentComplete: number;
	};

	type Member = {
		id: number;
		name: string;
		role: string;
		joinedAt: string;
	};

	const statuses = ['To Do', 'In Progress', 'In Review', 'Revision', 'Approved'] as const;

	let { data }: PageProps = $props();

	let tasks = $state<Task[]>([]);
	let members = $state<Member[]>([]);
	let progress = $state<DashboardProject | undefined>();
	let isLoading = $state(true);
	let hasLoaded = $state(false);
	let errorMessage = $state('');
	let showCreateForm = $state(false);
	let isCreating = $state(false);
	let createError = $state('');
	let taskTitle = $state('');
	let taskDescription = $state('');
	let taskPriority = $state('Medium');
	let taskDueDate = $state('');
	let assigneeId = $state<number | null>(null);

	const canManage = $derived(data.user?.role === 'Admin' || data.user?.role === 'PM');

	async function readJson(response: Response): Promise<{ message?: unknown }> {
		return (await response.json().catch(() => ({}))) as { message?: unknown };
	}

	async function loadBoard(clearError = true) {
		if (!hasLoaded) isLoading = true;
		if (clearError) errorMessage = '';

		try {
			const taskResponse = await fetch('/api/tasks');
			const dashboardResponse = await fetch('/api/dashboard');
			if (!taskResponse.ok || !dashboardResponse.ok) {
				const failed = !taskResponse.ok ? taskResponse : dashboardResponse;
				const body = await readJson(failed);
				throw new Error(
					typeof body.message === 'string' ? body.message : 'Unable to load project board'
				);
			}

			const taskValue: unknown = await taskResponse.json();
			const dashboardValue: unknown = await dashboardResponse.json();
			if (!Array.isArray(taskValue)) throw new Error('Unable to read task data');

			tasks = taskValue.filter(
				(task: unknown): task is Task =>
					typeof task === 'object' &&
					task !== null &&
					'id' in task &&
					'projectId' in task &&
					'id' in task &&
					'title' in task &&
					'description' in task &&
					'status' in task &&
					'priority' in task &&
					'assigneeId' in task &&
					'assigneeName' in task &&
					'dueDate' in task &&
					'version' in task &&
					typeof task.id === 'number' &&
					typeof task.projectId === 'number' &&
					task.projectId === data.project.id &&
					typeof task.title === 'string' &&
					typeof task.status === 'string' &&
					typeof task.priority === 'string' &&
					typeof task.version === 'number'
			);

			if (
				typeof dashboardValue === 'object' &&
				dashboardValue !== null &&
				'projects' in dashboardValue &&
				Array.isArray(dashboardValue.projects)
			) {
				progress = dashboardValue.projects.find(
					(item: unknown): item is DashboardProject =>
						typeof item === 'object' &&
						item !== null &&
						'id' in item &&
						typeof item.id === 'number' &&
						item.id === data.project.id
				);
			}

			if (canManage) {
				const memberResponse = await fetch(`/api/projects/${data.project.id}/members`);
				if (!memberResponse.ok) {
					const body = await readJson(memberResponse);
					throw new Error(
						typeof body.message === 'string' ? body.message : 'Unable to load members'
					);
				}
				const memberValue: unknown = await memberResponse.json();
				if (!Array.isArray(memberValue)) throw new Error('Unable to read member data');
				members = memberValue.filter(
					(member: unknown): member is Member =>
						typeof member === 'object' &&
						member !== null &&
						'id' in member &&
						'name' in member &&
						'role' in member &&
						member.role === 'Developer' &&
						typeof member.id === 'number' &&
						typeof member.name === 'string' &&
						'joinedAt' in member &&
						typeof member.joinedAt === 'string'
				);
				if (assigneeId === null) assigneeId = members[0]?.id ?? null;
			}
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Unable to load project board';
		} finally {
			hasLoaded = true;
			isLoading = false;
		}
	}

	$effect(() => {
		void loadBoard();
	});

	function nextStatus(task: Task): 'In Progress' | 'In Review' | null {
		if (data.user?.role !== 'Developer' || task.assigneeId !== data.user.id) {
			return null;
		}
		if (task.status === 'To Do') return 'In Progress';
		if (task.status === 'In Progress') return 'In Review';
		if (task.status === 'Revision') return 'In Progress';
		return null;
	}

	async function changeTaskStatus(task: Task) {
		const toStatus = nextStatus(task);
		if (!toStatus) return;

		try {
			const response = await fetch(`/api/tasks/${task.id}/status`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ toStatus, version: task.version })
			});

			if (!response.ok) {
				const body = await readJson(response);
				if (response.status === 409) {
					errorMessage = 'Data has changed, please refresh the page';
					return;
				}
				errorMessage =
					typeof body.message === 'string' ? body.message : 'Unable to change task status';
				if (response.status === 403 || response.status === 422) {
					await loadBoard(false);
				}
				return;
			}

			errorMessage = '';
			await loadBoard(false);
		} catch {
			errorMessage = 'Unable to connect to the server';
		}
	}

	async function createTask(event: SubmitEvent) {
		event.preventDefault();
		createError = '';
		isCreating = true;

		try {
			const body: Record<string, unknown> = {
				title: taskTitle,
				description: taskDescription || null,
				priority: taskPriority,
				dueDate: taskDueDate || null
			};
			if (assigneeId !== null) body.assigneeId = assigneeId;

			const response = await fetch(`/api/projects/${data.project.id}/tasks`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});

			if (!response.ok) {
				const responseBody = await readJson(response);
				createError =
					typeof responseBody.message === 'string' ? responseBody.message : 'Unable to create task';
				return;
			}

			taskTitle = '';
			taskDescription = '';
			taskPriority = 'Medium';
			taskDueDate = '';
			showCreateForm = false;
			await loadBoard();
		} catch {
			createError = 'Unable to connect to the server';
		} finally {
			isCreating = false;
		}
	}
</script>

<svelte:head>
	<title>{data.project.name} | Khawarizmi WorkOS</title>
</svelte:head>

<main class="project-page">
	<section class="project-summary">
		<div>
			<p class="back-link"><a href={resolve('/projects')}>Back to projects</a></p>
			<h1>{data.project.name}</h1>
		</div>
		{#if canManage}
			<button
				type="button"
				class="primary-button"
				onclick={() => (showCreateForm = !showCreateForm)}
			>
				New task
			</button>
		{/if}
	</section>

	<dl class="project-details">
		<div>
			<dt>Client</dt>
			<dd>{data.project.clientName}</dd>
		</div>
		<div>
			<dt>Deadline</dt>
			<dd>{data.project.deadline}</dd>
		</div>
		<div>
			<dt>Progress</dt>
			<dd>{progress?.approvedCount ?? 0} / {progress?.taskCount ?? 0} Approved</dd>
		</div>
	</dl>

	<div class="progress-track" aria-label="Project progress">
		<div class="progress-fill" style={`width: ${progress?.percentComplete ?? 0}%`}></div>
	</div>

	{#if canManage && showCreateForm}
		<section class="create-card" aria-labelledby="create-task-title">
			<h2 id="create-task-title">New task</h2>
			{#if createError}
				<p class="error" role="alert">{createError}</p>
			{/if}
			<form onsubmit={createTask}>
				<div class="form-grid">
					<div class="field">
						<label for="task-title">Title</label>
						<input id="task-title" name="title" bind:value={taskTitle} required />
					</div>
					<div class="field">
						<label for="task-description">Description</label>
						<textarea id="task-description" name="description" bind:value={taskDescription}
						></textarea>
					</div>
					<div class="field">
						<label for="task-priority">Priority</label>
						<select id="task-priority" name="priority" bind:value={taskPriority}>
							<option value="Low">Low</option>
							<option value="Medium">Medium</option>
							<option value="High">High</option>
						</select>
					</div>
					<div class="field">
						<label for="task-due-date">Due date</label>
						<input id="task-due-date" name="dueDate" type="date" bind:value={taskDueDate} />
					</div>
					<div class="field">
						<label for="task-assignee">Assignee</label>
						<select id="task-assignee" name="assigneeId" bind:value={assigneeId}>
							<option value={null}>Unassigned</option>
							{#each members as member (member.id)}
								<option value={member.id}>{member.name}</option>
							{/each}
						</select>
					</div>
				</div>
				<div class="form-actions">
					<button type="button" class="secondary-button" onclick={() => (showCreateForm = false)}>
						Cancel
					</button>
					<button type="submit" class="primary-button" disabled={isCreating}>
						{isCreating ? 'Creating...' : 'Create task'}
					</button>
				</div>
			</form>
		</section>
	{/if}

	{#if errorMessage}
		<div class="board-alert" role="alert">
			<p>{errorMessage}</p>
			<button
				type="button"
				class="alert-close"
				aria-label="Close error message"
				onclick={() => (errorMessage = '')}
			>
				<span aria-hidden="true">&times;</span>
			</button>
		</div>
	{/if}

	{#if isLoading}
		<p class="loading" role="status">Loading tasks...</p>
	{:else}
		<div class="board">
			{#each statuses as status (status)}
				<section class="board-column" aria-labelledby={`column-${status.replaceAll(' ', '-')}`}>
					<h2 id={`column-${status.replaceAll(' ', '-')}`}>{status}</h2>
					<div class="task-list">
						{#each tasks.filter((task) => task.status === status) as task (task.id)}
							<article class="task-card">
								<h3>
									<a class="task-title-link" href={resolve('/tasks/[id]', { id: String(task.id) })}>
										{task.title}
									</a>
								</h3>
								<p class="task-meta"><span>Priority</span> {task.priority}</p>
								<p class="task-meta">
									<span>Due</span>
									{task.dueDate ?? 'No due date'}
								</p>
								<p class="task-meta">
									<span>Assignee</span>
									{task.assigneeName ?? 'Unassigned'}
								</p>
								{#if nextStatus(task)}
									<button
										type="button"
										class="status-button"
										onclick={() => changeTaskStatus(task)}
									>
										Move to {nextStatus(task)}
									</button>
								{/if}
							</article>
						{:else}
							<p class="column-empty">No tasks</p>
						{/each}
					</div>
				</section>
			{/each}
		</div>
	{/if}
</main>

<style>
	.project-page {
		width: min(1400px, 100%);
		margin: 0 auto;
		padding: var(--space-4) var(--space-3);
	}

	.project-summary,
	.project-details,
	.form-actions {
		display: flex;
	}

	.project-summary {
		margin-bottom: var(--space-2);
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.back-link {
		margin: 0 0 var(--space-1);
	}

	.back-link a {
		color: var(--color-accent);
		text-decoration: none;
	}

	h1,
	h2,
	h3,
	p {
		margin-top: 0;
	}

	h1 {
		margin-bottom: 0;
		font-size: 28px;
	}

	.project-details {
		width: 100%;
		margin: 0 0 var(--space-2);
		gap: var(--space-3);
	}

	.project-details div {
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

	.progress-track {
		height: 8px;
		margin-bottom: var(--space-3);
		overflow: hidden;
		background: var(--color-border);
		border-radius: var(--radius);
	}

	.progress-fill {
		height: 100%;
		background: var(--color-accent);
	}

	.create-card,
	.task-card,
	.board-column {
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.create-card {
		margin-bottom: var(--space-3);
		padding: var(--space-3);
	}

	.form-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-2);
	}

	.field {
		display: grid;
		gap: var(--space-1);
	}

	label {
		font-weight: 600;
	}

	input,
	select,
	textarea {
		width: 100%;
		min-height: 44px;
		padding: var(--space-1);
		color: var(--color-text);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		font: inherit;
	}

	textarea {
		min-height: 88px;
		resize: vertical;
	}

	.form-actions {
		margin-top: var(--space-3);
		justify-content: flex-end;
		gap: var(--space-1);
	}

	.primary-button,
	.secondary-button,
	.status-button {
		min-height: 44px;
		padding: 0 var(--space-2);
		border-radius: var(--radius);
		font-weight: 600;
	}

	.primary-button {
		color: #ffffff;
		background: var(--color-accent);
		border: 1px solid var(--color-accent);
	}

	.secondary-button,
	.status-button {
		color: var(--color-accent);
		background: var(--color-surface);
		border: 1px solid var(--color-accent);
	}

	.board {
		display: grid;
		grid-template-columns: repeat(5, minmax(180px, 1fr));
		gap: var(--space-2);
		align-items: start;
	}

	.board-column {
		min-width: 0;
		padding: var(--space-2);
	}

	.board-column h2 {
		margin: 0 0 var(--space-2);
		font-size: 16px;
	}

	.task-list {
		display: grid;
		gap: var(--space-1);
	}

	.task-card {
		padding: var(--space-2);
	}

	.task-card h3 {
		margin-bottom: var(--space-2);
		font-size: 16px;
	}

	.task-title-link {
		color: var(--color-text);
		text-decoration: none;
	}

	.task-title-link:hover {
		color: var(--color-accent);
		text-decoration: underline;
	}

	.task-meta {
		margin-bottom: 4px;
		color: var(--color-secondary);
		font-size: 14px;
	}

	.task-meta span {
		color: var(--color-text);
		font-weight: 600;
	}

	.status-button {
		width: 100%;
		margin-top: var(--space-1);
	}

	.column-empty,
	.loading,
	.error {
		color: var(--color-secondary);
	}

	.error {
		margin: 0 0 var(--space-2);
		padding: var(--space-1) var(--space-2);
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
		border-radius: var(--radius);
	}

	.board-alert {
		position: sticky;
		z-index: 20;
		top: var(--space-2);
		display: flex;
		width: 100%;
		min-height: 52px;
		margin: 0 0 var(--space-2);
		padding: var(--space-1) var(--space-1) var(--space-1) var(--space-2);
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
		border-radius: var(--radius);
		box-shadow: 0 2px 8px rgba(23, 25, 28, 0.08);
	}

	.board-alert p {
		margin: 0;
		font-weight: 600;
	}

	.alert-close {
		display: grid;
		flex: 0 0 44px;
		width: 44px;
		height: 44px;
		padding: 0;
		color: var(--color-error);
		background: transparent;
		border: 0;
		border-radius: var(--radius);
		cursor: pointer;
		place-items: center;
		font-size: 24px;
		line-height: 1;
	}

	.alert-close:hover,
	.alert-close:active {
		color: var(--color-error);
		background: transparent;
		border: 0;
		box-shadow: none;
	}

	@media (max-width: 1000px) {
		.board {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 520px) {
		.project-summary,
		.project-details {
			align-items: stretch;
			flex-direction: column;
		}

		.project-details {
			display: grid;
		}

		.primary-button,
		.form-actions,
		.form-actions button {
			width: 100%;
		}

		.form-grid,
		.board {
			grid-template-columns: 1fr;
		}

		.form-actions {
			flex-direction: column-reverse;
		}
	}
</style>
