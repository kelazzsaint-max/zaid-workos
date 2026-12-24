import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad, LayoutServerLoadEvent } from './$types';

// Pengecekan login dipusatkan untuk seluruh aplikasi setelah login.
export const load: LayoutServerLoad = (event: LayoutServerLoadEvent) => {
	const { locals, url } = event;
	if (!locals.user && url.pathname !== '/login') {
		return redirect(303, '/login');
	}

	if (!locals.user) return {};

	return {
		user: {
			id: locals.user.id,
			name: locals.user.name,
			role: locals.user.role
		}
	};
};
