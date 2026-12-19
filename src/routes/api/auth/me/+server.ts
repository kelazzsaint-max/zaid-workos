import { json } from '@sveltejs/kit';

// GET /api/auth/me: data pengguna yang sedang login.
export function GET({ locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const { id, name, role } = locals.user;
	return json({ id, name, role });
}
