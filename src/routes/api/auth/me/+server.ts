import { json } from '@sveltejs/kit';

export function GET({ locals }) {
	if (!locals.user) {
		return json({ message: 'Not logged in' }, { status: 401 });
	}

	const { id, name, role } = locals.user;
	return json({ id, name, role });
}
