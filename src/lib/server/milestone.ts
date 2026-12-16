import { asc, eq } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { milestone, task } from './db/schema.ts';
import { punyaAkses } from './akses-db.ts';
import { tanggalValid } from './proyek.ts';

type Db = ReturnType<typeof getDb>;
type Pengguna = { id: number; role: string; clientId: number | null };

export async function daftarMilestone(db: Db, user: Pengguna, projectId: number) {
	if (!(await punyaAkses(db, user, projectId))) return null;

	const daftar = await db
		.select()
		.from(milestone)
		.where(eq(milestone.projectId, projectId))
		.orderBy(asc(milestone.id));
	const tugas = await db
		.select({ milestoneId: task.milestoneId, status: task.status })
		.from(task)
		.where(eq(task.projectId, projectId));

	return daftar.map((m) => {
		const milik = tugas.filter((t) => t.milestoneId === m.id);
		return {
			...m,
			jumlahTask: milik.length,
			jumlahApproved: milik.filter((t) => t.status === 'Approved').length
		};
	});
}

export async function buatMilestone(
	d1: D1Database,
	user: Pengguna,
	projectId: number,
	input: { title?: unknown; dueDate?: unknown }
) {
	const db = getDb(d1);

	if (!(await punyaAkses(db, user, projectId))) {
		return { status: 404, body: { pesan: 'Proyek tidak ditemukan' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { pesan: 'Hanya Admin atau PM yang boleh membuat milestone' } };
	}

	const judul = typeof input.title === 'string' ? input.title.trim() : '';
	if (judul === '') return { status: 400, body: { pesan: 'title wajib diisi' } };

	let dueDate: string | null = null;
	if (input.dueDate !== undefined && input.dueDate !== null) {
		if (typeof input.dueDate !== 'string' || !tanggalValid(input.dueDate)) {
			return { status: 400, body: { pesan: 'dueDate harus berformat YYYY-MM-DD' } };
		}
		dueDate = input.dueDate;
	}

	const [baru] = await db
		.insert(milestone)
		.values({ projectId, title: judul, dueDate })
		.returning();

	try {
		await d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				VALUES (?, 'buat milestone', 'Milestone', ?, ?, NULL, ?, ?)`
			)
			.bind(user.id, baru.id, projectId, judul, new Date().toISOString())
			.run();
	} catch {
		await db.delete(milestone).where(eq(milestone.id, baru.id));
		return { status: 500, body: { pesan: 'Gagal membuat milestone' } };
	}

	return { status: 201, body: baru };
}
