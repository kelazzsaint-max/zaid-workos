<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let isSending = $state(false);
	let errorMessage = $state('');

	// Logout dilakukan lewat endpoint backend agar sesi database ikut dibatalkan.
	async function logout() {
		errorMessage = '';
		isSending = true;

		try {
			const response = await fetch('/api/auth/logout', { method: 'POST' });
			if (!response.ok) {
				const body = (await response.json().catch(() => ({}))) as { message?: unknown };
				errorMessage = typeof body.message === 'string' ? body.message : 'Unable to sign out';
				return;
			}

			await goto(resolve('/login'), { invalidateAll: true });
		} catch {
			errorMessage = 'Unable to connect to the server';
		} finally {
			isSending = false;
		}
	}
</script>

<svelte:head>
	<title>Projects | Khawarizmi WorkOS</title>
</svelte:head>

<main class="projects-page">
	<section class="profile-card" aria-labelledby="projects-title">
		<h1 id="projects-title">Projects</h1>

		<dl>
			<div>
				<dt>Name</dt>
				<dd>{data.user.name}</dd>
			</div>
			<div>
				<dt>Role</dt>
				<dd>{data.user.role}</dd>
			</div>
		</dl>

		{#if errorMessage}
			<p class="error" role="alert">{errorMessage}</p>
		{/if}

		<button type="button" onclick={logout} disabled={isSending}>
			{isSending ? 'Signing out...' : 'Logout'}
		</button>
	</section>
</main>

<style>
	.projects-page {
		display: grid;
		min-height: 100vh;
		padding: var(--space-3);
		place-items: start center;
	}

	.profile-card {
		width: 100%;
		max-width: 640px;
		margin-top: var(--space-4);
		padding: var(--space-3);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	h1 {
		margin: 0 0 var(--space-3);
		font-size: 24px;
		line-height: 1.25;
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

	button {
		min-width: 120px;
		padding: 0 var(--space-2);
		color: var(--color-accent);
		background: var(--color-surface);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius);
		font-weight: 600;
	}

	button:hover:not(:disabled) {
		color: #ffffff;
		background: var(--color-accent-hover);
	}

	.error {
		margin: 0 0 var(--space-2);
		padding: var(--space-1) var(--space-2);
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
		border-radius: var(--radius);
	}
</style>
