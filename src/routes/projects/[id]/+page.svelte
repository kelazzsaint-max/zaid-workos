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

	type AvailableUser = {
		id: number;
		name: string;
		role: string;
	};

	type Milestone = {
		id: number;
		projectId: number;
		title: string;
		dueDate: string | null;
		taskCount: number;
		approvedCount: number;
	};

	const statuses = ['To Do', 'In Progress', 'In Review', 'Revision', 'Approved'] as const;

	let { data }: PageProps = $props();

	let tasks = $state<Task[]>([]);
	let members = $state<Member[]>([]);
	let availableUsers = $state<AvailableUser[]>([]);
	let milestones = $state<Milestone[]>([]);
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
	let milestoneId = $state<number | null>(null);
	let selectedUserId = $state<number | null>(null);
	let memberError = $state('');
	let isAddingMember = $state(false);
	let milestoneTitle = $state('');
	let milestoneDueDate = $state('');
	let milestoneError = $state('');
	let isAddingMilestone = $state(false);
	let movingTaskIds = $state<number[]>([]);

	const canManage = $derived(data.user?.role === 'Admin' || data.user?.role === 'PM');

	async function readJson(response: Response): Promise<{ message?: unknown }> {
		return (await response.json().catch(() => ({}))) as { message?: unknown };
	}

	function isMilestoneList(value: unknown): value is Milestone[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'projectId' in item &&
					'title' in item &&
					'dueDate' in item &&
					'taskCount' in item &&
					'approvedCount' in item &&
					typeof item.id === 'number' &&
					typeof item.projectId === 'number' &&
					typeof item.title === 'string' &&
					(typeof item.dueDate === 'string' || item.dueDate === null) &&
					typeof item.taskCount === 'number' &&
					typeof item.approvedCount === 'number'
			)
		);
	}

	function isAvailableUserList(value: unknown): value is AvailableUser[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'name' in item &&
					'role' in item &&
					typeof item.id === 'number' &&
					typeof item.name === 'string' &&
					typeof item.role === 'string'
			)
		);
	}

	async function loadBoard(clearError = true) {
		if (!hasLoaded) isLoading = true;
		if (clearError) errorMessage = '';

		try {
			const taskResponse = await fetch('/api/tasks');
			const dashboardResponse = await fetch('/api/dashboard');
			const milestoneResponse = await fetch(`/api/projects/${data.project.id}/milestones`);
			if (!taskResponse.ok || !dashboardResponse.ok || !milestoneResponse.ok) {
				const failed = !taskResponse.ok
					? taskResponse
					: !dashboardResponse.ok
						? dashboardResponse
						: milestoneResponse;
				const body = await readJson(failed);
				throw new Error(
					typeof body.message === 'string' ? body.message : 'Unable to load project board'
				);
			}

			const taskValue: unknown = await taskResponse.json();
			const dashboardValue: unknown = await dashboardResponse.json();
			const milestoneValue: unknown = await milestoneResponse.json();
			if (!Array.isArray(taskValue)) throw new Error('Unable to read task data');
			if (!isMilestoneList(milestoneValue)) throw new Error('Unable to read milestone data');
			milestones = milestoneValue;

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
						typeof member.id === 'number' &&
						typeof member.name === 'string' &&
						typeof member.role === 'string' &&
						'joinedAt' in member &&
						typeof member.joinedAt === 'string'
				);

				const userResponse = await fetch('/api/users');
				if (!userResponse.ok) {
					const body = await readJson(userResponse);
					throw new Error(typeof body.message === 'string' ? body.message : 'Unable to load users');
				}
				const userValue: unknown = await userResponse.json();
				if (!isAvailableUserList(userValue)) throw new Error('Unable to read user data');
				const memberIds = new Set(members.map((member) => member.id));
				availableUsers = userValue.filter((user) => !memberIds.has(user.id));

				if (assigneeId === null) {
					assigneeId = members.find((member) => member.role === 'Developer')?.id ?? null;
				}
				if (selectedUserId === null) selectedUserId = availableUsers[0]?.id ?? null;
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

		movingTaskIds = [...movingTaskIds, task.id];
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
		} finally {
			movingTaskIds = movingTaskIds.filter((id) => id !== task.id);
		}
	}

	async function addMember() {
		memberError = '';
		if (selectedUserId === null) {
			memberError = 'Please select a user';
			return;
		}

		isAddingMember = true;
		try {
			const response = await fetch(`/api/projects/${data.project.id}/members`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId: selectedUserId })
			});
			if (!response.ok) {
				const body = await readJson(response);
				memberError = typeof body.message === 'string' ? body.message : 'Unable to add member';
				return;
			}

			selectedUserId = null;
			await loadBoard(false);
		} catch {
			memberError = 'Unable to connect to the server';
		} finally {
			isAddingMember = false;
		}
	}

	async function addMilestone(event: SubmitEvent) {
		event.preventDefault();
		milestoneError = '';
		isAddingMilestone = true;

		try {
			const response = await fetch(`/api/projects/${data.project.id}/milestones`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: milestoneTitle,
					dueDate: milestoneDueDate || null
				})
			});
			if (!response.ok) {
				const body = await readJson(response);
				milestoneError =
					typeof body.message === 'string' ? body.message : 'Unable to add milestone';
				return;
			}

			milestoneTitle = '';
			milestoneDueDate = '';
			await loadBoard(false);
		} catch {
			milestoneError = 'Unable to connect to the server';
		} finally {
			isAddingMilestone = false;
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
			if (milestoneId !== null) body.milestoneId = milestoneId;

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
			milestoneId = null;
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

	<div class="project-sections">
		{#if canManage}
			<details class="compact-section">
				<summary>Members</summary>
				<div class="section-content">
					{#if memberError}
						<p class="error" role="alert">{memberError}</p>
					{/if}
					{#if members.length === 0}
						<p class="empty-text">No members</p>
					{:else}
						<ul class="member-list">
							{#each members as member (member.id)}
								<li>
									<strong>{member.name}</strong>
									<span>{member.role}</span>
								</li>
							{/each}
						</ul>
					{/if}

					<div class="member-form">
						<label for="member-user">Add member</label>
						<select id="member-user" bind:value={selectedUserId} disabled={isAddingMember}>
							<option value={null}>Select a user</option>
							{#each availableUsers as user (user.id)}
								<option value={user.id}>{user.name} ({user.role})</option>
							{/each}
						</select>
						<button
							type="button"
							class="secondary-button {isAddingMember ? 'btn-loading' : ''}"
							onclick={addMember}
							disabled={isAddingMember || selectedUserId === null}
							aria-busy={isAddingMember}
						>
							{#if isAddingMember}
								<span class="spinner" aria-hidden="true"></span>
								<span>Adding...</span>
							{:else}
								Add member
							{/if}
						</button>
					</div>
				</div>
			</details>
		{/if}

		<details class="compact-section">
			<summary>Milestones</summary>
			<div class="section-content">
				{#if milestoneError}
					<p class="error" role="alert">{milestoneError}</p>
				{/if}
				{#if milestones.length === 0}
					<p class="empty-text">No milestones</p>
				{:else}
					<ul class="milestone-list">
						{#each milestones as milestone (milestone.id)}
							<li>
								<div>
									<strong>{milestone.title}</strong>
									<span>{milestone.dueDate ?? 'No due date'}</span>
								</div>
								<span>{milestone.approvedCount} / {milestone.taskCount} Approved</span>
							</li>
						{/each}
					</ul>
				{/if}

				{#if canManage}
					<form class="milestone-form" onsubmit={addMilestone}>
						<div class="field">
							<label for="milestone-title">Title</label>
							<input id="milestone-title" name="title" bind:value={milestoneTitle} required />
						</div>
						<div class="field">
							<label for="milestone-due-date">Due date</label>
							<input
								id="milestone-due-date"
								name="dueDate"
								type="date"
								bind:value={milestoneDueDate}
							/>
						</div>
						<button
							type="submit"
							class="secondary-button {isAddingMilestone ? 'btn-loading' : ''}"
							disabled={isAddingMilestone}
							aria-busy={isAddingMilestone}
						>
							{#if isAddingMilestone}
								<span class="spinner" aria-hidden="true"></span>
								<span>Adding...</span>
							{:else}
								Add milestone
							{/if}
						</button>
					</form>
				{/if}
			</div>
		</details>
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
							{#each members.filter((member) => member.role === 'Developer') as member (member.id)}
								<option value={member.id}>{member.name}</option>
							{/each}
						</select>
					</div>
					<div class="field">
						<label for="task-milestone">Milestone</label>
						<select id="task-milestone" name="milestoneId" bind:value={milestoneId}>
							<option value={null}>No milestone</option>
							{#each milestones as milestone (milestone.id)}
								<option value={milestone.id}>{milestone.title}</option>
							{/each}
						</select>
					</div>
				</div>
				<div class="form-actions">
					<button type="button" class="secondary-button" onclick={() => (showCreateForm = false)}>
						Cancel
					</button>
					<button
						type="submit"
						class="primary-button {isCreating ? 'btn-loading' : ''}"
						disabled={isCreating}
						aria-busy={isCreating}
					>
						{#if isCreating}
							<span class="spinner" aria-hidden="true"></span>
							<span>Creating...</span>
						{:else}
							Create task
						{/if}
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
										class="status-button {movingTaskIds.includes(task.id) ? 'btn-loading' : ''}"
										onclick={() => changeTaskStatus(task)}
										disabled={movingTaskIds.includes(task.id)}
										aria-busy={movingTaskIds.includes(task.id)}
									>
										{#if movingTaskIds.includes(task.id)}
											<span class="spinner" aria-hidden="true"></span>
											<span>Moving...</span>
										{:else}
											Move to {nextStatus(task)}
										{/if}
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
		width: min(1120px, 100%);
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

	.project-sections {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-2);
		margin-bottom: var(--space-3);
	}

	.compact-section {
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.compact-section summary {
		min-height: 44px;
		padding: var(--space-1) var(--space-2);
		cursor: pointer;
		font-weight: 700;
	}

	.section-content {
		padding: var(--space-2);
		border-top: 1px solid var(--color-border);
	}

	.member-list,
	.milestone-list {
		display: grid;
		gap: var(--space-1);
		margin: 0 0 var(--space-2);
		padding: 0;
		list-style: none;
	}

	.member-list li,
	.milestone-list li {
		display: flex;
		min-height: 44px;
		padding: var(--space-1) 0;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		border-bottom: 1px solid var(--color-border);
	}

	.member-list li:last-child,
	.milestone-list li:last-child {
		border-bottom: 0;
	}

	.member-list li span,
	.milestone-list li span,
	.empty-text {
		color: var(--color-secondary);
	}

	.milestone-list li div {
		display: grid;
		gap: 4px;
	}

	.member-form,
	.milestone-form {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: var(--space-1);
		align-items: end;
	}

	.member-form label,
	.milestone-form .field {
		grid-column: 1 / -1;
	}

	.member-form select,
	.milestone-form input {
		grid-column: 1;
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
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 12px;
		align-items: start;
	}

	.board-column {
		min-width: 0;
		padding: var(--space-1);
	}

	.board-column h2 {
		margin: 0 0 var(--space-2);
		font-size: 16px;
	}

	.task-list {
		display: grid;
		gap: var(--space-2);
	}

	.task-card {
		min-width: 0;
		padding: var(--space-1);
	}

	.task-card h3 {
		margin-bottom: var(--space-2);
		font-size: 16px;
		overflow-wrap: anywhere;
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
		margin-top: var(--space-2);
		padding: 0 var(--space-1);
		font-size: 14px;
		white-space: nowrap;
		justify-content: center;
	}

	.status-button:hover:not(:disabled),
	.status-button:focus-visible:not(:disabled) {
		color: #ffffff;
		background: var(--color-accent);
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

	@media (min-width: 640px) and (max-width: 1023px) {
		.board {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@media (max-width: 1000px) {
		.project-sections {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 639px) {
		.board {
			grid-template-columns: 1fr;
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
