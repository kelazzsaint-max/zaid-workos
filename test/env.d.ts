// Tipe tambahan khusus tes: daftar migrasi yang disuntikkan lewat vitest.d1.config.ts.
declare namespace Cloudflare {
	interface Env {
		TEST_MIGRATIONS: import('cloudflare:test').D1Migration[];
	}
}
