<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import './layout.css';

	let { children, data }: LayoutProps = $props();
	let isSigningOut = $state(false);
	let logoutError = $state('');
	const isLoginPage = $derived(page.url.pathname === '/login');

	// Logout membatalkan sesi di server sebelum membuka halaman login.
	async function logout() {
		logoutError = '';
		isSigningOut = true;

		try {
			const response = await fetch('/api/auth/logout', { method: 'POST' });
			if (!response.ok) {
				const body: unknown = await response.json().catch(() => ({}));
				const message =
					typeof body === 'object' &&
					body !== null &&
					'message' in body &&
					typeof body.message === 'string'
						? body.message
						: 'Unable to sign out';
				logoutError = message;
				return;
			}

			await goto(resolve('/login'), { invalidateAll: true });
		} catch {
			logoutError = 'Unable to connect to the server';
		} finally {
			isSigningOut = false;
		}
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="app-shell">
	{#if !isLoginPage && data.user}
		<header class="app-header">
			<div class="header-inner">
				<a class="app-name" href={resolve('/projects')}>Khawarizmi WorkOS</a>

				<div class="account">
					<div class="account-text">
						<span class="account-name">{data.user.name}</span>
						<span class="account-role">{data.user.role}</span>
					</div>
					<button type="button" class="logout-button" onclick={logout} disabled={isSigningOut}>
						{isSigningOut ? 'Signing out...' : 'Logout'}
					</button>
				</div>
			</div>
		</header>

		{#if logoutError}
			<p class="logout-error" role="alert">{logoutError}</p>
		{/if}
	{/if}

	{@render children()}
</div>

<style>
	.app-shell {
		min-height: 100vh;
	}

	.app-header {
		background: var(--color-surface);
		border-bottom: 1px solid var(--color-border);
	}

	.header-inner {
		display: flex;
		width: min(1120px, 100%);
		min-height: 72px;
		margin: 0 auto;
		padding: 0 var(--space-3);
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
	}

	.app-name {
		color: var(--color-text);
		font-size: 18px;
		font-weight: 700;
		text-decoration: none;
	}

	.account {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.account-text {
		display: grid;
		text-align: right;
	}

	.account-name {
		font-weight: 600;
	}

	.account-role {
		color: var(--color-secondary);
		font-size: 14px;
	}

	.logout-button {
		min-width: 88px;
		min-height: 44px;
		padding: 0 var(--space-2);
		color: var(--color-accent);
		background: var(--color-surface);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius);
		font-weight: 600;
	}

	.logout-button:hover:not(:disabled) {
		color: #ffffff;
		background: var(--color-accent-hover);
	}

	.logout-error {
		width: min(1120px, calc(100% - (2 * var(--space-3))));
		margin: var(--space-2) auto 0;
		padding: var(--space-1) var(--space-2);
		color: var(--color-error);
		background: var(--color-error-background);
		border: 1px solid #f2b8b5;
		border-radius: var(--radius);
	}

	@media (max-width: 480px) {
		.header-inner {
			align-items: flex-start;
			padding-top: var(--space-1);
			padding-bottom: var(--space-1);
		}

		.account-text {
			display: none;
		}
	}
</style>
