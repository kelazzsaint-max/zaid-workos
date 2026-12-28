import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// Pengalihan halaman depan berdasarkan apakah pengguna sudah memiliki sesi.
export const load: PageServerLoad = ({ locals }) => {
	return redirect(303, locals.user ? '/dashboard' : '/login');
};
