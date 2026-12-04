import { json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { getDb } from '#lib/server/db/index.ts';
import { client } from '#lib/server/db/schema.ts';

export async function GET() {
	try {
		const db = getDb(env.DB);
		const hasil = await db.select().from(client);

		return json({ jumlahClient: hasil.length });
	} catch (e) {
		return json({ pesan: 'Gagal', detail: String(e) }, { status: 500 });
	}
}
