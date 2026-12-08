import path from 'node:path';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
	const migrations = await readD1Migrations(path.join(import.meta.dirname, 'drizzle'));

	return {
		plugins: [
			cloudflareTest({
				wrangler: { configPath: './wrangler.test.jsonc' },
				miniflare: { bindings: { TEST_MIGRATIONS: migrations } }
			})
		],
		test: {
			include: ['src/**/*.d1.test.ts'],
			setupFiles: ['./test/apply-migrations.ts']
		}
	};
});
