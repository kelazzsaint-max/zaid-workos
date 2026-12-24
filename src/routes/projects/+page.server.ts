import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Halaman proyek hanya dapat dibuka setelah sesi diverifikasi di server.
export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) return redirect(303, '/login');

	return {
		user: {
			name: locals.user.name,
			role: locals.user.role
		}
	};
};
