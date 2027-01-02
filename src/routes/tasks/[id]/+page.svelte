<script lang="ts">
	import type { PageProps } from './$types';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';

	type CommentItem = {
		id: number;
		taskId: number;
		userId: number;
		author: string;
		body: string;
		createdAt: string;
	};

	type ApprovalItem = {
		id: number;
		taskId: number;
		projectId: number;
		clientUserId: number;
		clientName: string;
		decision: 'Approved' | 'Revision';
		reason: string | null;
		createdAt: string;
	};

	type ActivityItem = {
		id: number;
		actorName: string;
		action: string;
		before: string | Record<string, string | null> | null;
		after: string | Record<string, string | null> | null;
		createdAt: string;
	};

	type MemberItem = {
		id: number;
		name: string;
		role: string;
		joinedAt: string;
	};

	type MilestoneItem = {
		id: number;
		projectId: number;
		title: string;
		dueDate: string | null;
		taskCount: number;
		approvedCount: number;
	};

	type TaskDetail = {
		id: number;
		projectId: number;
		projectName: string;
		clientId: number;
		clientName: string;
		milestoneId: number | null;
		title: string;
		description: string | null;
		status: string;
		priority: string;
		assigneeId: number | null;
		assigneeName: string | null;
		dueDate: string | null;
		version: number;
	};

	let { data }: PageProps = $props();

	const initialTask = untrack(() => data.task);
	const initialComments = untrack(() => data.comments);
	const initialApprovals = untrack(() => data.approvals);
	const initialActivity = untrack(() => data.activity);

	let task = $state<TaskDetail>(initialTask);
	let comments = $state<CommentItem[]>(initialComments);
	let approvals = $state<ApprovalItem[]>(initialApprovals);
	let activities = $state<ActivityItem[]>(initialActivity);
	let members = $state<MemberItem[]>([]);
	let milestones = $state<MilestoneItem[]>([]);
	let commentBody = $state('');
	let revisionReason = $state('');
	let showRevisionForm = $state(false);
	let isApproving = $state(false);
	let isSendingRevision = $state(false);
	let isCommenting = $state(false);
	let errorMessage = $state('');
	let showEditForm = $state(false);
	let editSending = $state(false);
	let editError = $state('');
	let editTitle = $state('');
	let editDescription = $state('');
	let editPriority = $state('Medium');
	let editDueDate = $state('');
	let editAssigneeId = $state<number | null>(null);
	let editMilestoneId = $state<number | null>(null);

	const isClient = $derived(data.user?.role === 'Client');
	const canManage = $derived(data.user?.role === 'Admin' || data.user?.role === 'PM');
	const canDecide = $derived(isClient && task.status === 'In Review');
	const canEdit = $derived(canManage && task.status !== 'Approved');

	function formatJakarta(value: string): string {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return value;
		return new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Asia/Jakarta',
			dateStyle: 'medium',
			timeStyle: 'short'
		}).format(date);
	}

	function formatActivityValue(value: string | Record<string, string | null> | null): string {
		if (value === null) return 'None';
		if (typeof value === 'string') return value;

		const labels: Record<string, string> = {
			title: 'Title',
			description: 'Description',
			priority: 'Priority',
			dueDate: 'Due date',
			assigneeId: 'Assignee',
			milestoneId: 'Milestone',
			status: 'Status'
		};

		return Object.entries(value)
			.map(([key, item]) => `${labels[key] ?? key}: ${item ?? 'None'}`)
			.join(' | ');
	}

	async function readJson(response: Response): Promise<{ message?: unknown }> {
		return (await response.json().catch(() => ({}))) as { message?: unknown };
	}

	function isTaskDetail(value: unknown): value is TaskDetail {
		return (
			typeof value === 'object' &&
			value !== null &&
			'id' in value &&
			'projectId' in value &&
			'projectName' in value &&
			'title' in value &&
			'status' in value &&
			'priority' in value &&
			'version' in value &&
			typeof value.id === 'number' &&
			typeof value.projectId === 'number' &&
			typeof value.projectName === 'string' &&
			typeof value.title === 'string' &&
			typeof value.status === 'string' &&
			typeof value.priority === 'string' &&
			typeof value.version === 'number'
		);
	}

	function isCommentList(value: unknown): value is CommentItem[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'taskId' in item &&
					'userId' in item &&
					'author' in item &&
					'body' in item &&
					'createdAt' in item &&
					typeof item.id === 'number' &&
					typeof item.taskId === 'number' &&
					typeof item.userId === 'number' &&
					typeof item.author === 'string' &&
					typeof item.body === 'string' &&
					typeof item.createdAt === 'string'
			)
		);
	}

	function isApprovalList(value: unknown): value is ApprovalItem[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'taskId' in item &&
					'projectId' in item &&
					'clientUserId' in item &&
					'clientName' in item &&
					'decision' in item &&
					'reason' in item &&
					'createdAt' in item &&
					typeof item.id === 'number' &&
					typeof item.taskId === 'number' &&
					typeof item.projectId === 'number' &&
					typeof item.clientUserId === 'number' &&
					typeof item.clientName === 'string' &&
					(item.decision === 'Approved' || item.decision === 'Revision') &&
					(typeof item.reason === 'string' || item.reason === null) &&
					typeof item.createdAt === 'string'
			)
		);
	}

	function isActivityList(value: unknown): value is ActivityItem[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'actorName' in item &&
					'action' in item &&
					'before' in item &&
					'after' in item &&
					'createdAt' in item &&
					typeof item.id === 'number' &&
					typeof item.actorName === 'string' &&
					typeof item.action === 'string' &&
					typeof item.createdAt === 'string'
			)
		);
	}

	function isMemberList(value: unknown): value is MemberItem[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'name' in item &&
					'role' in item &&
					'joinedAt' in item &&
					typeof item.id === 'number' &&
					typeof item.name === 'string' &&
					typeof item.role === 'string' &&
					typeof item.joinedAt === 'string'
			)
		);
	}

	function isMilestoneList(value: unknown): value is MilestoneItem[] {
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

	async function refreshTaskData() {
		try {
			const [taskResponse, commentsResponse, approvalsResponse] = await Promise.all([
				fetch(`/api/tasks/${task.id}`),
				fetch(`/api/tasks/${task.id}/comments`),
				fetch(`/api/tasks/${task.id}/approvals`)
			]);
			const activityResponse = canManage ? await fetch(`/api/tasks/${task.id}/activity`) : null;
			if (taskResponse.ok) {
				const value: unknown = await taskResponse.json();
				if (isTaskDetail(value)) task = value;
			}
			if (commentsResponse.ok) {
				const value: unknown = await commentsResponse.json();
				if (isCommentList(value)) comments = value;
			}
			if (approvalsResponse.ok) {
				const value: unknown = await approvalsResponse.json();
				if (isApprovalList(value)) approvals = value;
			}
			if (activityResponse?.ok) {
				const value: unknown = await activityResponse.json();
				if (isActivityList(value)) activities = value;
			}
			if (canManage) {
				const [memberResponse, milestoneResponse] = await Promise.all([
					fetch(`/api/projects/${task.projectId}/members`),
					fetch(`/api/projects/${task.projectId}/milestones`)
				]);
				if (memberResponse.ok) {
					const value: unknown = await memberResponse.json();
					if (isMemberList(value)) members = value;
				}
				if (milestoneResponse.ok) {
					const value: unknown = await milestoneResponse.json();
					if (isMilestoneList(value)) milestones = value;
				}
			}
		} catch {
			errorMessage = 'Unable to refresh task data';
		}
	}

	async function openEditForm() {
		editError = '';
		editTitle = task.title;
		editDescription = task.description ?? '';
		editPriority = task.priority;
		editDueDate = task.dueDate ?? '';
		editAssigneeId = task.assigneeId;
		editMilestoneId = task.milestoneId;
		showEditForm = true;

		try {
			const [memberResponse, milestoneResponse] = await Promise.all([
				fetch(`/api/projects/${task.projectId}/members`),
				fetch(`/api/projects/${task.projectId}/milestones`)
			]);
			if (memberResponse.ok) {
				const value: unknown = await memberResponse.json();
				if (isMemberList(value)) members = value;
			}
			if (milestoneResponse.ok) {
				const value: unknown = await milestoneResponse.json();
				if (isMilestoneList(value)) milestones = value;
			}
		} catch {
			editError = 'Unable to load edit options';
		}
	}

	async function submitTaskEdit(event: SubmitEvent) {
		event.preventDefault();
		editError = '';

		const changes: Record<string, unknown> = { version: task.version };
		if (editTitle !== task.title) changes.title = editTitle;
		if ((editDescription || '') !== (task.description ?? '')) {
			changes.description = editDescription.trim() === '' ? null : editDescription;
		}
		if (editPriority !== task.priority) changes.priority = editPriority;
		if ((editDueDate || '') !== (task.dueDate ?? '')) {
			changes.dueDate = editDueDate || null;
		}
		if (editAssigneeId !== task.assigneeId) changes.assigneeId = editAssigneeId;
		if (editMilestoneId !== task.milestoneId) changes.milestoneId = editMilestoneId;

		if (Object.keys(changes).length === 1) {
			editError = 'No changes requested';
			return;
		}

		editSending = true;
		try {
			const response = await fetch(`/api/tasks/${task.id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(changes)
			});
			if (!response.ok) {
				const result = await readJson(response);
				if (response.status === 409) {
					errorMessage = 'Data has changed, please refresh the page';
					return;
				}
				editError = typeof result.message === 'string' ? result.message : 'Unable to update task';
				return;
			}

			showEditForm = false;
			await refreshTaskData();
		} catch {
			editError = 'Unable to connect to the server';
		} finally {
			editSending = false;
		}
	}

	async function submitComment(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';

		const body = commentBody.trim();
		if (!body) {
			errorMessage = 'Comment is required';
			return;
		}
		if (body.length > 2000) {
			errorMessage = 'Comment must be at most 2000 characters';
			return;
		}

		isCommenting = true;
		try {
			const response = await fetch(`/api/tasks/${task.id}/comments`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ body })
			});
			if (!response.ok) {
				const result = await readJson(response);
				errorMessage =
					typeof result.message === 'string' ? result.message : 'Unable to write comment';
				return;
			}

			commentBody = '';
			await refreshTaskData();
		} catch {
			errorMessage = 'Unable to connect to the server';
		} finally {
			isCommenting = false;
		}
	}

	async function makeDecision(decision: 'Approved' | 'Revision') {
		errorMessage = '';

		if (decision === 'Revision' && revisionReason.trim() === '') {
			errorMessage = 'A revision reason is required';
			return;
		}

		isApproving = decision === 'Approved';
		isSendingRevision = decision === 'Revision';
		try {
			const response = await fetch(
				decision === 'Approved'
					? `/api/tasks/${task.id}/approve`
					: `/api/tasks/${task.id}/request-revision`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						version: task.version,
						...(decision === 'Revision' ? { reason: revisionReason } : {})
					})
				}
			);

			if (!response.ok) {
				const result = await readJson(response);
				if (response.status === 409) {
					errorMessage = 'Data has changed, please refresh the page';
					return;
				}
				errorMessage =
					typeof result.message === 'string' ? result.message : 'Unable to save decision';
				return;
			}

			revisionReason = '';
			showRevisionForm = false;
			await refreshTaskData();
		} catch {
			errorMessage = 'Unable to connect to the server';
		} finally {
			isApproving = false;
			isSendingRevision = false;
		}
	}
</script>

<svelte:head>
	<title>{task.title} | Khawarizmi WorkOS</title>
</svelte:head>

<main class="task-page">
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

	<section class="task-header">
		<div>
			<p class="back-link">
				<a href={resolve('/projects/[id]', { id: String(task.projectId) })}>
					Back to project board
				</a>
			</p>
			<h1>{task.title}</h1>
		</div>
	</section>

	<section class="detail-card" aria-label="Task details">
		<dl class="task-details">
			<div>
				<dt>Project</dt>
				<dd>{task.projectName}</dd>
			</div>
			<div>
				<dt>Status</dt>
				<dd>{task.status}</dd>
			</div>
			<div>
				<dt>Priority</dt>
				<dd>{task.priority}</dd>
			</div>
			<div>
				<dt>Due date</dt>
				<dd>{task.dueDate ?? 'No due date'}</dd>
			</div>
			<div>
				<dt>Assignee</dt>
				<dd>{task.assigneeName ?? 'Unassigned'}</dd>
			</div>
		</dl>

		<div class="description">
			<h2>Description</h2>
			<p>{task.description ?? 'No description'}</p>
		</div>

		{#if canDecide}
			<div class="decision-actions">
				<button
					type="button"
					class="primary-button {isApproving ? 'btn-loading' : ''}"
					onclick={() => makeDecision('Approved')}
					disabled={isApproving || isSendingRevision}
					aria-busy={isApproving}
				>
					{#if isApproving}
						<span class="spinner" aria-hidden="true"></span>
						<span>Approving...</span>
					{:else}
						Approve
					{/if}
				</button>
				<button
					type="button"
					class="secondary-button"
					onclick={() => (showRevisionForm = !showRevisionForm)}
					disabled={isApproving || isSendingRevision}
				>
					Request revision
				</button>
			</div>

			{#if showRevisionForm}
				<form
					class="revision-form"
					onsubmit={(event) => {
						event.preventDefault();
						void makeDecision('Revision');
					}}
				>
					<label for="revision-reason">Revision reason</label>
					<textarea id="revision-reason" name="reason" bind:value={revisionReason} required
					></textarea>
					<button
						type="submit"
						class="secondary-button {isSendingRevision ? 'btn-loading' : ''}"
						disabled={isSendingRevision}
						aria-busy={isSendingRevision}
					>
						{#if isSendingRevision}
							<span class="spinner" aria-hidden="true"></span>
							<span>Sending...</span>
						{:else}
							Send revision request
						{/if}
					</button>
				</form>
			{/if}
		{/if}
	</section>

	{#if canEdit}
		<section class="edit-card" aria-labelledby="edit-task-title">
			<div class="edit-heading">
				<h2 id="edit-task-title">Edit task</h2>
				<button
					type="button"
					class="secondary-button"
					onclick={() => {
						if (showEditForm) {
							showEditForm = false;
						} else {
							void openEditForm();
						}
					}}
				>
					{showEditForm ? 'Close' : 'Edit'}
				</button>
			</div>

			{#if showEditForm}
				{#if editError}
					<p class="error" role="alert">{editError}</p>
				{/if}
				<form class="edit-form" onsubmit={submitTaskEdit}>
					<div class="edit-grid">
						<div class="field">
							<label for="edit-task-title">Title</label>
							<input id="edit-task-title" bind:value={editTitle} required />
						</div>
						<div class="field">
							<label for="edit-task-description">Description</label>
							<textarea id="edit-task-description" bind:value={editDescription}></textarea>
						</div>
						<div class="field">
							<label for="edit-task-priority">Priority</label>
							<select id="edit-task-priority" bind:value={editPriority}>
								<option value="Low">Low</option>
								<option value="Medium">Medium</option>
								<option value="High">High</option>
							</select>
						</div>
						<div class="field">
							<label for="edit-task-due-date">Due date</label>
							<input id="edit-task-due-date" type="date" bind:value={editDueDate} />
						</div>
						<div class="field">
							<label for="edit-task-assignee">Assignee</label>
							<select id="edit-task-assignee" bind:value={editAssigneeId}>
								<option value={null}>Unassigned</option>
								{#each members.filter((member) => member.role === 'Developer') as member (member.id)}
									<option value={member.id}>{member.name}</option>
								{/each}
							</select>
						</div>
						<div class="field">
							<label for="edit-task-milestone">Milestone</label>
							<select id="edit-task-milestone" bind:value={editMilestoneId}>
								<option value={null}>No milestone</option>
								{#each milestones as milestone (milestone.id)}
									<option value={milestone.id}>{milestone.title}</option>
								{/each}
							</select>
						</div>
					</div>
					<div class="edit-actions">
						<button type="button" class="secondary-button" onclick={() => (showEditForm = false)}>
							Cancel
						</button>
						<button
							type="submit"
							class="primary-button {editSending ? 'btn-loading' : ''}"
							disabled={editSending}
							aria-busy={editSending}
						>
							{#if editSending}
								<span class="spinner" aria-hidden="true"></span>
								<span>Saving...</span>
							{:else}
								Save changes
							{/if}
						</button>
					</div>
				</form>
			{/if}
		</section>
	{/if}

	{#if canManage}
		<section class="change-history-card" aria-labelledby="change-history-title">
			<h2 id="change-history-title">Change history</h2>
			{#if activities.length === 0}
				<p class="empty-text">No changes</p>
			{:else}
				<div class="change-history-list">
					{#each activities as activity (activity.id)}
						<article class="change-history-item">
							<div class="change-history-meta">
								<strong>{activity.actorName}</strong>
								<span>{formatJakarta(activity.createdAt)}</span>
							</div>
							<p class="activity-action">{activity.action}</p>
							<div class="activity-values">
								<p><span>Before:</span> {formatActivityValue(activity.before)}</p>
								<p><span>After:</span> {formatActivityValue(activity.after)}</p>
							</div>
						</article>
					{/each}
				</div>
			{/if}
		</section>
	{/if}

	<section class="content-grid">
		<div class="comments-card">
			<h2>Comments</h2>
			{#if comments.length === 0}
				<p class="empty-text">No comments</p>
			{:else}
				<div class="comment-list">
					{#each comments as comment (comment.id)}
						<article class="comment-item">
							<div class="comment-meta">
								<strong>{comment.author}</strong>
								<span>{formatJakarta(comment.createdAt)}</span>
							</div>
							<p>{comment.body}</p>
						</article>
					{/each}
				</div>
			{/if}

			<form class="comment-form" onsubmit={submitComment}>
				<label for="comment-body">Write a comment</label>
				<textarea id="comment-body" name="body" maxlength="2000" bind:value={commentBody} required
				></textarea>
				<div class="comment-actions">
					<span>{commentBody.length}/2000</span>
					<button
						type="submit"
						class="primary-button {isCommenting ? 'btn-loading' : ''}"
						disabled={isCommenting || !commentBody.trim()}
						aria-busy={isCommenting}
					>
						{#if isCommenting}
							<span class="spinner" aria-hidden="true"></span>
							<span>Posting...</span>
						{:else}
							Post comment
						{/if}
					</button>
				</div>
			</form>
		</div>

		<div class="history-card">
			<h2>Decision history</h2>
			{#if approvals.length === 0}
				<p class="empty-text">No decisions</p>
			{:else}
				<div class="history-list">
					{#each approvals as approval (approval.id)}
						<article class="history-item">
							<div class="history-meta">
								<strong>{approval.clientName}</strong>
								<span>{formatJakarta(approval.createdAt)}</span>
							</div>
							<p class="decision">{approval.decision}</p>
							{#if approval.reason}
								<p>{approval.reason}</p>
							{/if}
						</article>
					{/each}
				</div>
			{/if}
		</div>
	</section>
</main>

<style>
	.task-page {
		width: min(1120px, 100%);
		margin: 0 auto;
		padding: var(--space-4) var(--space-3);
	}

	.task-header {
		margin-bottom: var(--space-3);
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

	.detail-card,
	.comments-card,
	.history-card,
	.edit-card,
	.change-history-card {
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.detail-card,
	.comments-card,
	.history-card,
	.edit-card,
	.change-history-card {
		padding: var(--space-3);
	}

	.task-details {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: var(--space-2);
		margin: 0 0 var(--space-3);
	}

	.task-details div,
	.comment-meta,
	.history-meta {
		display: grid;
		gap: 4px;
	}

	dt,
	.comment-meta span,
	.history-meta span {
		color: var(--color-secondary);
		font-size: 14px;
	}

	dd {
		margin: 0;
		font-weight: 600;
	}

	.description p {
		margin-bottom: 0;
		white-space: pre-wrap;
	}

	.edit-card,
	.change-history-card {
		margin-bottom: var(--space-3);
	}

	.edit-heading {
		display: flex;
		margin-bottom: var(--space-2);
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.edit-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-2);
	}

	.field {
		display: grid;
		gap: var(--space-1);
	}

	.edit-actions {
		display: flex;
		margin-top: var(--space-3);
		justify-content: flex-end;
		gap: var(--space-1);
	}

	.change-history-list {
		display: grid;
		gap: var(--space-1);
	}

	.change-history-item {
		padding: var(--space-2);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.change-history-meta {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: var(--space-1);
		color: var(--color-secondary);
		font-size: 14px;
	}

	.activity-action {
		color: var(--color-accent);
		font-weight: 700;
	}

	.activity-values p {
		margin: 4px 0 0;
	}

	.activity-values span {
		color: var(--color-text);
		font-weight: 600;
	}

	.decision-actions,
	.comment-actions,
	.revision-form,
	.comment-form {
		display: flex;
		gap: var(--space-1);
	}

	.decision-actions {
		margin-top: var(--space-3);
	}

	.revision-form,
	.comment-form {
		flex-direction: column;
	}

	.revision-form {
		margin-top: var(--space-2);
	}

	label {
		font-weight: 600;
	}

	textarea,
	.primary-button,
	.secondary-button {
		border-radius: var(--radius);
		font: inherit;
	}

	textarea {
		width: 100%;
		min-height: 96px;
		padding: var(--space-1);
		resize: vertical;
		border: 1px solid var(--color-border);
	}

	.primary-button,
	.secondary-button {
		min-height: 44px;
		padding: 0 var(--space-2);
		font-weight: 600;
	}

	.primary-button {
		color: #ffffff;
		background: var(--color-accent);
		border: 1px solid var(--color-accent);
	}

	.secondary-button {
		color: var(--color-accent);
		background: var(--color-surface);
		border: 1px solid var(--color-accent);
	}

	.content-grid {
		display: grid;
		grid-template-columns: minmax(0, 2fr) minmax(260px, 1fr);
		gap: var(--space-2);
		margin-top: var(--space-3);
	}

	.comment-list,
	.history-list {
		display: grid;
		gap: var(--space-1);
	}

	.comment-item,
	.history-item {
		padding: var(--space-2);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.comment-item p,
	.history-item p {
		margin: var(--space-1) 0 0;
		white-space: pre-wrap;
	}

	.comment-meta,
	.history-meta {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
	}

	.comment-form {
		margin-top: var(--space-3);
	}

	.comment-actions {
		align-items: center;
		justify-content: space-between;
		color: var(--color-secondary);
		font-size: 14px;
	}

	.empty-text {
		color: var(--color-secondary);
	}

	.decision {
		color: var(--color-accent);
		font-weight: 700;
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
		cursor: pointer;
		place-items: center;
		font-size: 24px;
	}

	@media (max-width: 800px) {
		.task-details,
		.content-grid,
		.edit-grid {
			grid-template-columns: 1fr;
		}

		.task-details {
			gap: var(--space-2);
		}
	}

	@media (max-width: 520px) {
		.decision-actions,
		.comment-actions {
			align-items: stretch;
			flex-direction: column;
		}

		.decision-actions button,
		.comment-actions button {
			width: 100%;
		}

		.comment-meta,
		.history-meta {
			grid-template-columns: 1fr;
		}
	}
</style>
