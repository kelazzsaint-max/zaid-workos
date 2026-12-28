import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Pengguna yang sudah login tidak perlu membuka halaman login lagi.
export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) return redirect(303, '/dashboard');
};
