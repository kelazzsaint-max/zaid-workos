<script lang="ts">
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';

	type Project = {
		id: number;
		name: string;
		clientId: number;
		clientName: string;
		deadline: string;
	};

	type ProjectProgress = {
		id: number;
		taskCount: number;
		approvedCount: number;
		percentComplete: number;
	};

	type Client = {
		id: number;
		name: string;
	};

	type DashboardResponse = {
		projects: ProjectProgress[];
	};

	let { data }: PageProps = $props();

	let projects = $state<Project[]>([]);
	let progress = $state<ProjectProgress[]>([]);
	let clients = $state<Client[]>([]);
	let isLoading = $state(true);
	let errorMessage = $state('');
	let showCreateForm = $state(false);
	let isCreating = $state(false);
	let createError = $state('');
	let projectName = $state('');
	let clientId = $state<number | null>(null);
	let deadline = $state('');

	const canCreate = $derived(data.user?.role === 'Admin' || data.user?.role === 'PM');

	async function readJson(response: Response): Promise<{ message?: unknown }> {
		return (await response.json().catch(() => ({}))) as { message?: unknown };
	}

	function isProjectList(value: unknown): value is Project[] {
		return (
			Array.isArray(value) &&
			value.every(
				(project: unknown) =>
					typeof project === 'object' &&
					project !== null &&
					'id' in project &&
					'name' in project &&
					'clientId' in project &&
					'clientName' in project &&
					'deadline' in project &&
					typeof project.id === 'number' &&
					typeof project.name === 'string' &&
					typeof project.clientId === 'number' &&
					typeof project.clientName === 'string' &&
					typeof project.deadline === 'string'
			)
		);
	}

	function isProjectProgressResponse(value: unknown): value is DashboardResponse {
		return (
			typeof value === 'object' &&
			value !== null &&
			'projects' in value &&
			Array.isArray(value.projects) &&
			value.projects.every(
				(project: unknown) =>
					typeof project === 'object' &&
					project !== null &&
					'id' in project &&
					'taskCount' in project &&
					'approvedCount' in project &&
					'percentComplete' in project &&
					typeof project.id === 'number' &&
					typeof project.taskCount === 'number' &&
					typeof project.approvedCount === 'number' &&
					typeof project.percentComplete === 'number'
			)
		);
	}

	function isClientList(value: unknown): value is Client[] {
		return (
			Array.isArray(value) &&
			value.every(
				(client: unknown) =>
					typeof client === 'object' &&
					client !== null &&
					'id' in client &&
					'name' in client &&
					typeof client.id === 'number' &&
					typeof client.name === 'string'
			)
		);
	}

	async function loadProjects() {
		isLoading = true;
		errorMessage = '';

		try {
			const requests: Promise<Response>[] = [fetch('/api/projects'), fetch('/api/dashboard')];
			if (canCreate) requests.push(fetch('/api/clients'));

			const responses = await Promise.all(requests);
			for (const response of responses) {
				if (!response.ok) {
					const body = await readJson(response);
					throw new Error(
						typeof body.message === 'string' ? body.message : 'Unable to load projects'
					);
				}
			}

			const projectValue: unknown = await responses[0].json();
			const dashboardValue: unknown = await responses[1].json();

			if (!isProjectList(projectValue) || !isProjectProgressResponse(dashboardValue)) {
				throw new Error('Unable to read project data');
			}

			projects = projectValue;
			progress = dashboardValue.projects;

			if (canCreate) {
				const clientValue: unknown = await responses[2].json();
				if (!isClientList(clientValue)) throw new Error('Unable to read client data');

				clients = clientValue;
				if (clientId === null && clients.length > 0) clientId = clients[0].id;
			}
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Unable to load projects';
		} finally {
			isLoading = false;
		}
	}

	$effect(() => {
		void loadProjects();
	});

	const minimumDeadline = (() => {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone: 'Asia/Jakarta',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit'
		}).formatToParts(new Date());
		const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
		return `${values.year}-${values.month}-${values.day}`;
	})();

	function projectProgress(projectId: number): ProjectProgress | undefined {
		return progress.find((item) => item.id === projectId);
	}

	async function createProject(event: SubmitEvent) {
		event.preventDefault();
		createError = '';

		if (clientId === null) {
			createError = 'Please select a client';
			return;
		}

		isCreating = true;
		try {
			const response = await fetch('/api/projects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					name: projectName,
					clientId,
					deadline
				})
			});

			if (!response.ok) {
				const body = await readJson(response);
				createError = typeof body.message === 'string' ? body.message : 'Unable to create project';
				return;
			}

			projectName = '';
			clientId = clients[0]?.id ?? null;
			deadline = '';
			showCreateForm = false;
			await loadProjects();
		} catch {
			createError = 'Unable to connect to the server';
		} finally {
			isCreating = false;
		}
	}
</script>

<svelte:head>
	<title>Projects | Khawarizmi WorkOS</title>
</svelte:head>

<main class="projects-page">
	<div class="projects-heading">
		<h1>Projects</h1>
		{#if canCreate}
			<button
				type="button"
				class="primary-button"
				onclick={() => (showCreateForm = !showCreateForm)}
			>
				New project
			</button>
		{/if}
	</div>

	{#if canCreate && showCreateForm}
		<section class="create-card" aria-labelledby="create-project-title">
			<h2 id="create-project-title">New project</h2>
			{#if createError}
				<p class="error" role="alert">{createError}</p>
			{/if}

			<form onsubmit={createProject}>
				<div class="form-grid">
					<div class="field">
						<label for="project-name">Name</label>
						<input id="project-name" name="name" type="text" bind:value={projectName} required />
					</div>

					<div class="field">
						<label for="project-client">Client</label>
						<select
							id="project-client"
							name="clientId"
							bind:value={clientId}
							required
							disabled={isCreating}
						>
							{#if clients.length === 0}
								<option value={null}>No clients available</option>
							{:else}
								{#each clients as client (client.id)}
									<option value={client.id}>{client.name}</option>
								{/each}
							{/if}
						</select>
					</div>

					<div class="field">
						<label for="project-deadline">Deadline</label>
						<input
							id="project-deadline"
							name="deadline"
							type="date"
							bind:value={deadline}
							min={minimumDeadline}
							required
						/>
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
							Create project
						{/if}
					</button>
				</div>
			</form>
		</section>
	{/if}

	{#if errorMessage}
		<p class="error" role="alert">{errorMessage}</p>
	{:else if isLoading}
		<p class="loading" role="status">Loading projects...</p>
	{:else if projects.length === 0}
		<section class="empty-state">
			<h2>No projects</h2>
			<p>There are no projects available for this account.</p>
		</section>
	{:else}
		<div class="project-grid">
			{#each projects as project (project.id)}
				<a class="project-card-link" href={resolve('/projects/[id]', { id: String(project.id) })}>
					<article class="project-card">
						<h2>{project.name}</h2>
						<dl>
							<div>
								<dt>Client</dt>
								<dd>{project.clientName}</dd>
							</div>
							<div>
								<dt>Deadline</dt>
								<dd>{project.deadline}</dd>
							</div>
						</dl>
						<div class="progress-row">
							<span>
								{projectProgress(project.id)?.approvedCount ?? 0} /
								{projectProgress(project.id)?.taskCount ?? 0} Approved
							</span>
							<span>{projectProgress(project.id)?.percentComplete ?? 0}%</span>
						</div>
						<div
							class="progress-track"
							role="progressbar"
							aria-label={`${project.name} progress`}
							aria-valuemin="0"
							aria-valuemax="100"
							aria-valuenow={projectProgress(project.id)?.percentComplete ?? 0}
						>
							<div
								class="progress-fill"
								style={`width: ${projectProgress(project.id)?.percentComplete ?? 0}%`}
							></div>
						</div>
					</article>
				</a>
			{/each}
		</div>
	{/if}
</main>

<style>
	.projects-page {
		width: min(1120px, 100%);
		margin: 0 auto;
		padding: var(--space-4) var(--space-3);
	}

	.projects-heading {
		display: flex;
		margin-bottom: var(--space-3);
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	h1,
	h2,
	p {
		margin-top: 0;
	}

	h1 {
		margin-bottom: 0;
		font-size: 28px;
	}

	h2 {
		margin-bottom: var(--space-2);
		font-size: 18px;
	}

	.primary-button,
	.secondary-button {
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

	.primary-button:hover:not(:disabled) {
		background: var(--color-accent-hover);
	}

	.secondary-button {
		color: var(--color-text);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
	}

	.create-card,
	.project-card,
	.empty-state {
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
		grid-template-columns: repeat(3, minmax(0, 1fr));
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
	select {
		width: 100%;
		min-height: 44px;
		padding: 0 var(--space-1);
		color: var(--color-text);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.form-actions {
		display: flex;
		margin-top: var(--space-3);
		justify-content: flex-end;
		gap: var(--space-1);
	}

	.project-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-2);
	}

	.project-card {
		padding: var(--space-3);
	}

	.project-card-link {
		color: inherit;
		text-decoration: none;
	}

	dl {
		display: grid;
		gap: var(--space-2);
		margin: 0 0 var(--space-3);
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
		color: var(--color-secondary);
		font-size: 14px;
		justify-content: space-between;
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

	.loading,
	.empty-state,
	.error {
		border-radius: var(--radius);
	}

	.loading {
		color: var(--color-secondary);
	}

	.empty-state {
		padding: var(--space-4);
		text-align: center;
	}

	.empty-state p {
		margin-bottom: 0;
		color: var(--color-secondary);
	}

	.error {
		margin: 0 0 var(--space-2);
		padding: var(--space-1) var(--space-2);
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
	}

	@media (max-width: 800px) {
		.form-grid,
		.project-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 520px) {
		.projects-heading {
			align-items: stretch;
			flex-direction: column;
		}

		.form-grid,
		.project-grid {
			grid-template-columns: 1fr;
		}

		.form-actions {
			flex-direction: column-reverse;
		}

		.form-actions button {
			width: 100%;
		}
	}
</style>
