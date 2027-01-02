<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import './layout.css';

	let { children, data }: LayoutProps = $props();
	let isSigningOut = $state(false);
	let logoutError = $state('');
	let mobileMenuOpen = $state(false);
	let headerElement = $state<HTMLElement | null>(null);
	let unreadCount = $state(0);
	const isLoginPage = $derived(page.url.pathname === '/login');

	$effect(() => {
		const currentPath = page.url.pathname;
		if (currentPath && !isSigningOut) mobileMenuOpen = false;
	});

	$effect(() => {
		const currentPath = page.url.pathname;
		if (!currentPath) return;
		if (!isLoginPage && data.user) {
			void refreshUnreadCount();
		} else {
			unreadCount = 0;
		}
	});

	async function refreshUnreadCount() {
		try {
			const response = await fetch('/api/notifications');
			if (!response.ok) return;
			const value: unknown = await response.json();
			if (Array.isArray(value)) {
				unreadCount = value.filter(
					(item: unknown) =>
						typeof item === 'object' && item !== null && 'isRead' in item && item.isRead === false
				).length;
			}
		} catch {
			// Kegagalan hitung tidak boleh menutupi header atau halaman.
		}
	}

	onMount(() => {
		const handleUnreadUpdate = () => {
			void refreshUnreadCount();
		};
		window.addEventListener('notifications-updated', handleUnreadUpdate);
		return () => window.removeEventListener('notifications-updated', handleUnreadUpdate);
	});

	function handleWindowKeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && !isSigningOut) mobileMenuOpen = false;
	}

	function handleWindowClick(event: MouseEvent) {
		if (
			!isSigningOut &&
			mobileMenuOpen &&
			headerElement &&
			event.target instanceof Node &&
			!headerElement.contains(event.target)
		) {
			mobileMenuOpen = false;
		}
	}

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

			await goto(resolve('/login'), { refreshAll: true });
		} catch {
			logoutError = 'Unable to connect to the server';
		} finally {
			isSigningOut = false;
		}
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} onclick={handleWindowClick} />

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="app-shell">
	{#if !isLoginPage && data.user}
		<header class="app-header" bind:this={headerElement}>
			<div class="header-inner">
				<a class="app-name" href={resolve('/dashboard')}>Khawarizmi WorkOS</a>

				<nav class="desktop-nav" aria-label="Main navigation">
					<a
						href={resolve('/dashboard')}
						class={page.url.pathname === '/dashboard' ? 'active' : ''}
						aria-current={page.url.pathname === '/dashboard' ? 'page' : undefined}
					>
						Dashboard
					</a>
					<a
						href={resolve('/projects')}
						class={page.url.pathname === '/projects' || page.url.pathname.startsWith('/projects/')
							? 'active'
							: ''}
						aria-current={page.url.pathname === '/projects' ||
						page.url.pathname.startsWith('/projects/')
							? 'page'
							: undefined}
					>
						Projects
					</a>
					<a
						href={resolve('/notifications')}
						class={page.url.pathname === '/notifications' ? 'active' : ''}
						aria-current={page.url.pathname === '/notifications' ? 'page' : undefined}
					>
						<span>Notifications</span>
						{#if unreadCount > 0}
							<span class="nav-badge" aria-label={`${unreadCount} unread notifications`}>
								{unreadCount}
							</span>
						{/if}
					</a>
				</nav>

				<div class="desktop-account">
					<div class="account-text">
						<span class="account-name">{data.user.name}</span>
						<span class="account-role">{data.user.role}</span>
					</div>
					<button
						type="button"
						class="logout-button {isSigningOut ? 'btn-loading' : ''}"
						onclick={logout}
						disabled={isSigningOut}
						aria-busy={isSigningOut}
					>
						{#if isSigningOut}
							<span class="spinner" aria-hidden="true"></span>
							<span>Signing out...</span>
						{:else}
							Logout
						{/if}
					</button>
				</div>

				<button
					type="button"
					class="mobile-menu-button"
					aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
					aria-expanded={mobileMenuOpen}
					aria-controls="mobile-navigation"
					onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M4 7h16M4 12h16M4 17h16" />
					</svg>
					{#if unreadCount > 0}
						<span class="burger-badge" aria-label={`${unreadCount} unread notifications`}>
							{unreadCount}
						</span>
					{/if}
				</button>
			</div>

			{#if mobileMenuOpen}
				<div id="mobile-navigation" class="mobile-menu">
					<div class="mobile-account">
						<span class="account-name">{data.user.name}</span>
						<span class="account-role">{data.user.role}</span>
					</div>
					<nav aria-label="Mobile navigation">
						<a
							href={resolve('/dashboard')}
							class={page.url.pathname === '/dashboard' ? 'active' : ''}
							aria-current={page.url.pathname === '/dashboard' ? 'page' : undefined}
							onclick={() => (mobileMenuOpen = false)}
						>
							Dashboard
						</a>
						<a
							href={resolve('/projects')}
							class={page.url.pathname === '/projects' || page.url.pathname.startsWith('/projects/')
								? 'active'
								: ''}
							aria-current={page.url.pathname === '/projects' ||
							page.url.pathname.startsWith('/projects/')
								? 'page'
								: undefined}
							onclick={() => (mobileMenuOpen = false)}
						>
							Projects
						</a>
						<a
							href={resolve('/notifications')}
							class={page.url.pathname === '/notifications' ? 'active' : ''}
							aria-current={page.url.pathname === '/notifications' ? 'page' : undefined}
							onclick={() => (mobileMenuOpen = false)}
						>
							<span>Notifications</span>
							{#if unreadCount > 0}
								<span class="nav-badge" aria-label={`${unreadCount} unread notifications`}>
									{unreadCount}
								</span>
							{/if}
						</a>
					</nav>
					<button
						type="button"
						class="mobile-logout {isSigningOut ? 'btn-loading' : ''}"
						onclick={logout}
						disabled={isSigningOut}
						aria-busy={isSigningOut}
					>
						{#if isSigningOut}
							<span class="spinner" aria-hidden="true"></span>
							<span>Signing out...</span>
						{:else}
							Logout
						{/if}
					</button>
				</div>
			{/if}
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
		position: relative;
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
		gap: var(--space-2);
	}

	.app-name {
		min-width: 0;
		color: var(--color-text);
		font-size: 18px;
		font-weight: 700;
		text-decoration: none;
	}

	.desktop-nav {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: var(--space-1);
	}

	.desktop-nav a {
		min-height: 44px;
		padding: 0 var(--space-1);
		display: inline-flex;
		align-items: center;
		color: var(--color-secondary);
		border-radius: var(--radius);
		font-weight: 600;
		text-decoration: none;
	}

	.desktop-nav a:hover {
		color: var(--color-text);
	}

	.desktop-nav a.active {
		color: var(--color-accent);
		background: #edf3ff;
	}

	.nav-badge,
	.burger-badge {
		min-width: 20px;
		height: 20px;
		padding: 0 6px;
		display: inline-grid;
		align-items: center;
		justify-content: center;
		color: #ffffff;
		background: var(--color-error);
		border-radius: 10px;
		font-size: 12px;
		line-height: 1;
	}

	.desktop-nav a {
		gap: 6px;
	}

	.desktop-account {
		display: flex;
		margin-left: auto;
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
		width: 168px;
		min-width: 168px;
		min-height: 44px;
		padding: 0 var(--space-2);
		color: var(--color-accent);
		background: var(--color-surface);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius);
		font-weight: 600;
		justify-content: center;
		white-space: nowrap;
	}

	.logout-button:disabled,
	.mobile-logout:disabled {
		opacity: 1;
	}

	.logout-button .spinner,
	.mobile-logout .spinner {
		border-color: #ffffff;
		border-top-color: var(--color-error);
	}

	.logout-button:hover:not(:disabled) {
		color: #ffffff;
		background: var(--color-error);
		border-color: var(--color-error);
	}

	.logout-button:active:not(:disabled) {
		color: #ffffff;
		background: var(--color-error);
		border-color: var(--color-error);
	}

	.logout-button:focus-visible {
		outline: 3px solid var(--color-error);
		outline-offset: 2px;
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

	.mobile-menu-button,
	.mobile-menu {
		display: none;
	}

	@media (max-width: 639px) {
		.header-inner {
			min-height: 64px;
			padding: 0 var(--space-2);
		}

		@media (min-width: 640px) and (max-width: 800px) {
			.header-inner {
				padding: 0 var(--space-2);
				gap: var(--space-1);
			}

			.app-name {
				font-size: 16px;
			}

			.desktop-nav {
				gap: 2px;
			}

			.desktop-nav a {
				padding: 0 6px;
			}

			.account-text {
				display: none;
			}

			.desktop-account {
				gap: 4px;
			}
		}

		.app-name {
			width: 100%;
		}

		.desktop-nav,
		.desktop-account {
			display: none;
		}

		.mobile-menu-button {
			display: grid;
			position: relative;
			flex: 0 0 44px;
			width: 44px;
			height: 44px;
			padding: 10px;
			color: var(--color-text);
			background: transparent;
			border: 1px solid transparent;
			border-radius: var(--radius);
			cursor: pointer;
			place-items: center;
		}

		.burger-badge {
			position: absolute;
			top: 2px;
			right: 2px;
			min-width: 18px;
			height: 18px;
			padding: 0 5px;
			border: 2px solid var(--color-surface);
		}

		.mobile-menu-button svg {
			width: 24px;
			height: 24px;
			fill: none;
			stroke: currentColor;
			stroke-linecap: round;
			stroke-width: 2;
		}

		.mobile-menu {
			display: grid;
			position: absolute;
			z-index: 30;
			top: 64px;
			right: var(--space-1);
			left: var(--space-1);
			max-height: calc(100vh - 80px);
			padding: var(--space-2);
			overflow-y: auto;
			gap: var(--space-2);
			background: var(--color-surface);
			border: 1px solid var(--color-border);
			border-radius: var(--radius);
			box-shadow: 0 8px 24px rgba(23, 25, 28, 0.12);
			animation: mobile-menu-in 160ms ease-out;
		}

		.mobile-account {
			display: grid;
			gap: 2px;
			padding-bottom: var(--space-1);
			border-bottom: 1px solid var(--color-border);
		}

		.mobile-menu nav {
			display: grid;
			gap: 4px;
		}

		.mobile-menu nav a {
			min-height: 44px;
			padding: 0 var(--space-1);
			display: flex;
			align-items: center;
			color: var(--color-secondary);
			border-radius: var(--radius);
			font-weight: 600;
			text-decoration: none;
		}

		.mobile-menu nav a.active {
			color: var(--color-accent);
			background: #edf3ff;
		}

		.mobile-logout {
			width: 100%;
			min-height: 44px;
			padding: 0 var(--space-2);
			color: var(--color-accent);
			background: var(--color-surface);
			border: 1px solid var(--color-accent);
			border-radius: var(--radius);
			font-weight: 600;
			justify-content: center;
			white-space: nowrap;
		}

		.mobile-logout:hover:not(:disabled),
		.mobile-logout:active:not(:disabled) {
			color: #ffffff;
			background: var(--color-error);
			border-color: var(--color-error);
		}

		.mobile-logout:focus-visible {
			outline: 3px solid var(--color-error);
			outline-offset: 2px;
		}
	}

	@keyframes mobile-menu-in {
		from {
			opacity: 0;
			transform: translateY(-4px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.mobile-menu {
			animation: none;
		}
	}
</style>
