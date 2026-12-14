import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { client, project, projectMember, user as tabelUser } from './db/schema.ts';
import { punyaAkses } from './akses-db.ts';
import { idProyekBerhak } from './tugas.ts';

type Db = ReturnType<typeof getDb>;
type Pengguna = { id: number; role: string; clientId: number | null };

export function tanggalValid(teks: string): boolean {
	return /^\d{4}-\d{2}-\d{2}$/.test(teks) && !Number.isNaN(Date.parse(teks));
}

export async function daftarProyek(db: Db, user: Pengguna) {
	const ids = await idProyekBerhak(db, user);
	if (ids.length === 0) return [];

	return db.select().from(project).where(inArray(project.id, ids)).orderBy(asc(project.id));
}

export async function ambilProyek(db: Db, user: Pengguna, id: number) {
	if (!(await punyaAkses(db, user, id))) return null;

	const [p] = await db.select().from(project).where(eq(project.id, id)).limit(1);
	return p ?? null;
}

export async function buatProyek(
	d1: D1Database,
	user: Pengguna,
	input: { name?: unknown; clientId?: unknown; deadline?: unknown }
) {
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { pesan: 'Hanya Admin atau PM yang boleh membuat proyek' } };
	}

	const nama = typeof input.name === 'string' ? input.name.trim() : '';
	const deadline = typeof input.deadline === 'string' ? input.deadline : '';
	if (nama === '' || typeof input.clientId !== 'number' || !tanggalValid(deadline)) {
		return {
			status: 400,
			body: { pesan: 'name, clientId, dan deadline (YYYY-MM-DD) wajib diisi' }
		};
	}

	const db = getDb(d1);
	const [klien] = await db.select().from(client).where(eq(client.id, input.clientId)).limit(1);
	if (!klien) return { status: 422, body: { pesan: 'Klien tidak ditemukan' } };

	const [baru] = await db
		.insert(project)
		.values({ name: nama, clientId: klien.id, deadline, createdBy: user.id })
		.returning();
	const sekarang = new Date().toISOString();

	const perintah = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				VALUES (?, 'buat proyek', 'Project', ?, ?, NULL, ?, ?)`
			)
			.bind(user.id, baru.id, baru.id, nama, sekarang)
	];
	if (user.role === 'PM') {
		perintah.unshift(
			d1
				.prepare('INSERT INTO project_member (user_id, project_id, joined_at) VALUES (?, ?, ?)')
				.bind(user.id, baru.id, sekarang)
		);
	}

	try {
		await d1.batch(perintah);
	} catch {
		await db.delete(project).where(eq(project.id, baru.id));
		return { status: 500, body: { pesan: 'Gagal membuat proyek' } };
	}

	return { status: 201, body: baru };
}

export async function tambahAnggota(
	d1: D1Database,
	user: Pengguna,
	projectId: number,
	userIdBaru: unknown
) {
	const db = getDb(d1);

	if (!(await punyaAkses(db, user, projectId))) {
		return { status: 404, body: { pesan: 'Proyek tidak ditemukan' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { pesan: 'Hanya Admin atau PM yang boleh menambah anggota' } };
	}
	if (typeof userIdBaru !== 'number') {
		return { status: 400, body: { pesan: 'userId wajib diisi' } };
	}

	const [target] = await db.select().from(tabelUser).where(eq(tabelUser.id, userIdBaru)).limit(1);
	if (!target || (target.role !== 'PM' && target.role !== 'Developer')) {
		return { status: 422, body: { pesan: 'Hanya PM atau Developer yang bisa menjadi anggota' } };
	}

	const [ada] = await db
		.select()
		.from(projectMember)
		.where(and(eq(projectMember.userId, target.id), eq(projectMember.projectId, projectId)))
		.limit(1);
	if (ada) return { status: 409, body: { pesan: 'Sudah menjadi anggota proyek' } };

	const sekarang = new Date().toISOString();
	try {
		await d1.batch([
			d1
				.prepare('INSERT INTO project_member (user_id, project_id, joined_at) VALUES (?, ?, ?)')
				.bind(target.id, projectId, sekarang),
			d1
				.prepare(
					`INSERT INTO activity_log
						(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
					VALUES (?, 'tambah anggota', 'Project', ?, ?, NULL, ?, ?)`
				)
				.bind(user.id, projectId, projectId, `${target.name} (${target.role})`, sekarang)
		]);
	} catch {
		return { status: 409, body: { pesan: 'Sudah menjadi anggota proyek' } };
	}

	return { status: 201, body: { projectId, userId: target.id } };
}
