import { json } from '@sveltejs/kit';
import { users } from '#lib/users.ts';
import { sessions } from '#lib/sessions.ts';

export async function POST({ request, cookies }) {
	const body = (await request.json()) as { email?: unknown; password?: unknown };
	const user = users.find((u) => u.email === body.email && u.password === body.password);

	if (!user) {
		return json({ pesan: 'Email atau password salah' }, { status: 401 });
	}

	const token = crypto.randomUUID();
	sessions.set(token, user.id);

	cookies.set('sesi', token, { path: '/', httpOnly: true, sameSite: 'lax' });
	return json({ id: user.id, nama: user.nama, role: user.role });
}
