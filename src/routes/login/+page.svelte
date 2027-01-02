<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let errorMessage = $state('');
	let isSending = $state(false);

	// Mengirim kredensial ke endpoint login dan menampilkan pesan dari server.
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';
		isSending = true;

		try {
			const response = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ email, password })
			});
			const body = (await response.json().catch(() => ({}))) as { message?: unknown };

			if (!response.ok) {
				errorMessage = typeof body.message === 'string' ? body.message : 'Unable to sign in';
				return;
			}

			await goto(resolve('/dashboard'), { refreshAll: true });
		} catch {
			errorMessage = 'Unable to connect to the server';
		} finally {
			isSending = false;
		}
	}
</script>

<svelte:head>
	<title>Sign in | Khawarizmi WorkOS</title>
</svelte:head>

<main class="login-page">
	<section class="login-card" aria-labelledby="login-title">
		<h1 id="login-title">Sign in</h1>

		{#if errorMessage}
			<p class="error" role="alert">{errorMessage}</p>
		{/if}

		<form onsubmit={submit}>
			<div class="field">
				<label for="email">Email</label>
				<input
					id="email"
					name="email"
					type="email"
					autocomplete="email"
					bind:value={email}
					required
				/>
			</div>

			<div class="field">
				<label for="password">Password</label>
				<div class="password-field">
					<input
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						autocomplete="current-password"
						bind:value={password}
						required
					/>
					<button
						type="button"
						class="password-toggle"
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						aria-pressed={showPassword}
						onclick={() => (showPassword = !showPassword)}
					>
						{#if showPassword}
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path
									d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 4.2A11 11 0 0112 4c5.5 0 9 6 9 8a8.8 8.8 0 01-2.1 3.5M6.6 6.6C4.2 8.2 3 10.7 3 12c0 2 3.5 8 9 8a9.7 9.7 0 004.1-.9"
								/>
							</svg>
						{:else}
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M3 12s3.5-8 9-8 9 8 9 8-3.5 8-9 8-9-8-9-8z" />
								<circle cx="12" cy="12" r="3" />
							</svg>
						{/if}
					</button>
				</div>
			</div>

			<button
				type="submit"
				class="submit-button {isSending ? 'btn-loading' : ''}"
				disabled={isSending}
				aria-busy={isSending}
			>
				{#if isSending}
					<span class="spinner" aria-hidden="true"></span>
					<span>Signing in...</span>
				{:else}
					Sign in
				{/if}
			</button>
		</form>
	</section>
</main>

<style>
	.login-page {
		display: grid;
		min-height: 100vh;
		padding: var(--space-3);
		place-items: center;
	}

	.login-card {
		width: 100%;
		max-width: 360px;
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

	form {
		display: grid;
		gap: var(--space-2);
	}

	.field {
		display: grid;
		gap: var(--space-1);
	}

	label {
		font-weight: 600;
	}

	input {
		width: 100%;
		padding: 0 var(--space-1);
		color: var(--color-text);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	.password-field {
		position: relative;
		height: 44px;
	}

	.password-field input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 44px;
		padding-right: 52px;
		font: inherit;
	}

	input::-ms-reveal {
		display: none;
	}

	.password-toggle {
		position: absolute;
		top: 50%;
		right: 0;
		display: grid;
		width: 44px;
		height: 44px;
		margin: 0;
		padding: 10px;
		color: var(--color-text);
		background: transparent;
		border: 0;
		border-radius: 0;
		box-shadow: none;
		cursor: pointer;
		place-items: center;
		transform: translateY(-50%);
	}

	.password-toggle svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 1.8;
	}

	.password-toggle:hover {
		color: var(--color-text);
		background: transparent;
		border: 0;
		box-shadow: none;
	}

	.password-toggle:active {
		color: var(--color-text);
		background: transparent;
		border: 0;
		box-shadow: none;
		transform: translateY(-50%);
	}

	.submit-button {
		width: 100%;
		margin-top: var(--space-1);
		color: #ffffff;
		background: var(--color-accent);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius);
		font-weight: 600;
	}

	.submit-button:hover:not(:disabled) {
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
