<script lang="ts">
	import type { ErrorProps } from './$types';
	import { resolve } from '$app/paths';

	let { error }: ErrorProps = $props();
</script>

<main class="error-page">
	<section class="error-card" aria-labelledby="error-title">
		<h1 id="error-title">{error?.status === 404 ? 'Project not found' : 'Request failed'}</h1>
		<p>{error?.status === 404 ? 'The project is not available.' : 'Please try again.'}</p>
		<a href={resolve('/projects')}>Back to projects</a>
	</section>
</main>

<style>
	.error-page {
		display: grid;
		min-height: calc(100vh - 72px);
		padding: var(--space-3);
		place-items: center;
	}

	.error-card {
		width: 100%;
		max-width: 360px;
		padding: var(--space-3);
		text-align: center;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}

	h1 {
		margin: 0 0 var(--space-1);
		font-size: 24px;
	}

	p {
		color: var(--color-secondary);
	}

	a {
		color: var(--color-accent);
		font-weight: 600;
	}
</style>
