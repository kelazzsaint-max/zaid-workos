import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// GET /api/auth/me: data pengguna yang sedang login.
export const GET: RequestHandler = ({ locals }) => {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const { id, name, role } = locals.user;
	return json({ id, name, role });
};
