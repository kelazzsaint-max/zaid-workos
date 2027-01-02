<script lang="ts">
	type NotificationItem = {
		id: number;
		userId: number;
		message: string;
		isRead: boolean;
		createdAt: string;
	};

	let notifications = $state<NotificationItem[]>([]);
	let isLoading = $state(true);
	let errorMessage = $state('');
	let markingId = $state<number | null>(null);

	function isNotificationList(value: unknown): value is NotificationItem[] {
		return (
			Array.isArray(value) &&
			value.every(
				(item: unknown) =>
					typeof item === 'object' &&
					item !== null &&
					'id' in item &&
					'userId' in item &&
					'message' in item &&
					'isRead' in item &&
					'createdAt' in item &&
					typeof item.id === 'number' &&
					typeof item.userId === 'number' &&
					typeof item.message === 'string' &&
					typeof item.isRead === 'boolean' &&
					typeof item.createdAt === 'string'
			)
		);
	}

	function formatJakarta(value: string): string {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) return value;
		return new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Asia/Jakarta',
			dateStyle: 'medium',
			timeStyle: 'short'
		}).format(date);
	}

	async function readJson(response: Response): Promise<{ message?: unknown }> {
		return (await response.json().catch(() => ({}))) as { message?: unknown };
	}

	async function loadNotifications() {
		isLoading = true;
		errorMessage = '';
		try {
			const response = await fetch('/api/notifications');
			if (!response.ok) {
				const body = await readJson(response);
				throw new Error(
					typeof body.message === 'string' ? body.message : 'Unable to load notifications'
				);
			}

			const value: unknown = await response.json();
			if (!isNotificationList(value)) throw new Error('Unable to read notification data');
			notifications = value;
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Unable to load notifications';
		} finally {
			isLoading = false;
		}
	}

	$effect(() => {
		void loadNotifications();
	});

	async function markAsRead(notificationId: number) {
		errorMessage = '';
		markingId = notificationId;
		try {
			const response = await fetch(`/api/notifications/${notificationId}/read`, {
				method: 'PATCH'
			});
			if (!response.ok) {
				const body = await readJson(response);
				errorMessage =
					typeof body.message === 'string' ? body.message : 'Unable to mark notification as read';
				return;
			}

			notifications = notifications.map((notification) =>
				notification.id === notificationId ? { ...notification, isRead: true } : notification
			);
			window.dispatchEvent(new CustomEvent('notifications-updated'));
		} catch {
			errorMessage = 'Unable to connect to the server';
		} finally {
			markingId = null;
		}
	}
</script>

<svelte:head>
	<title>Notifications | Khawarizmi WorkOS</title>
</svelte:head>

<main class="notifications-page">
	<h1>Notifications</h1>

	{#if errorMessage}
		<p class="error" role="alert">{errorMessage}</p>
	{/if}

	{#if isLoading}
		<p class="loading" role="status">Loading notifications...</p>
	{:else if notifications.length === 0}
		<p class="empty-state">No notifications yet</p>
	{:else}
		<div class="notification-list">
			{#each notifications as notification (notification.id)}
				<article class={notification.isRead ? 'notification-card' : 'notification-card unread'}>
					<div class="notification-content">
						<div class="notification-heading">
							<h2>{notification.message}</h2>
							{#if !notification.isRead}
								<span class="unread-label">Unread</span>
							{/if}
						</div>
						<time datetime={notification.createdAt}>{formatJakarta(notification.createdAt)}</time>
					</div>
					{#if !notification.isRead}
						<button
							type="button"
							class="mark-read-button {markingId === notification.id ? 'btn-loading' : ''}"
							onclick={() => markAsRead(notification.id)}
							disabled={markingId === notification.id}
							aria-busy={markingId === notification.id}
						>
							{#if markingId === notification.id}
								<span class="spinner" aria-hidden="true"></span>
								<span>Marking...</span>
							{:else}
								Mark as read
							{/if}
						</button>
					{/if}
				</article>
			{/each}
		</div>
	{/if}
</main>

<style>
	.notifications-page {
		width: min(1120px, 100%);
		margin: 0 auto;
		padding: var(--space-4) var(--space-3);
	}

	h1,
	h2,
	p {
		margin-top: 0;
	}

	h1 {
		margin-bottom: var(--space-3);
		font-size: 28px;
	}

	h2 {
		margin-bottom: 0;
		font-size: 16px;
		line-height: 1.4;
	}

	.notification-list {
		display: grid;
		gap: var(--space-2);
	}

	.notification-card {
		display: flex;
		min-height: 88px;
		padding: var(--space-2);
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.notification-card.unread {
		border-left: 4px solid var(--color-accent);
		background: #fbfcff;
	}

	.notification-content {
		min-width: 0;
	}

	.notification-heading {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}

	.notification-card.unread h2 {
		font-weight: 800;
	}

	time {
		display: block;
		margin-top: 4px;
		color: var(--color-secondary);
		font-size: 14px;
	}

	.unread-label {
		flex: 0 0 auto;
		padding: 2px 8px;
		color: var(--color-accent);
		background: #edf3ff;
		border-radius: 10px;
		font-size: 12px;
		font-weight: 700;
	}

	.mark-read-button {
		flex: 0 0 auto;
		min-height: 44px;
		padding: 0 var(--space-2);
		color: var(--color-accent);
		background: var(--color-surface);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius);
		font-weight: 600;
	}

	.empty-state,
	.loading {
		margin: 0;
		padding: var(--space-3);
		color: var(--color-secondary);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		text-align: center;
	}

	.error {
		margin: 0 0 var(--space-2);
		padding: var(--space-1) var(--space-2);
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
		border-radius: var(--radius);
	}

	@media (max-width: 520px) {
		.notification-card {
			align-items: stretch;
			flex-direction: column;
		}

		.notification-heading {
			align-items: flex-start;
		}

		.mark-read-button {
			width: 100%;
		}
	}
</style>
