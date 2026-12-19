import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { client, project, projectMember, user as tabelUser } from './db/schema.ts';
import { hasAccess } from './access.ts';
import { allowedProjectIds } from './tasks.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

// Memeriksa teks tanggal berformat YYYY-MM-DD yang benar-benar ada di kalender.
export function isValidDate(teks: string): boolean {
	return /^\d{4}-\d{2}-\d{2}$/.test(teks) && !Number.isNaN(Date.parse(teks));
}

// Daftar proyek yang boleh dilihat pengguna.
export async function listProjects(db: Db, user: AppUser) {
	const ids = await allowedProjectIds(db, user);
	if (ids.length === 0) return [];

	return db.select().from(project).where(inArray(project.id, ids)).orderBy(asc(project.id));
}

// Satu proyek, atau null kalau tidak ada atau bukan hak pengguna.
export async function getProject(db: Db, user: AppUser, id: number) {
	if (!(await hasAccess(db, user, id))) return null;

	const [p] = await db.select().from(project).where(eq(project.id, id)).limit(1);
	return p ?? null;
}

// Membuat proyek baru (Admin atau PM); kalau pembuatnya PM, ia otomatis menjadi anggota.
export async function createProject(
	d1: D1Database,
	user: AppUser,
	input: { name?: unknown; clientId?: unknown; deadline?: unknown }
) {
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can create projects' } };
	}

	const nama = typeof input.name === 'string' ? input.name.trim() : '';
	const deadline = typeof input.deadline === 'string' ? input.deadline : '';
	if (nama === '' || typeof input.clientId !== 'number' || !isValidDate(deadline)) {
		return {
			status: 400,
			body: { message: 'name, clientId, and deadline (YYYY-MM-DD) are required' }
		};
	}

	const db = getDb(d1);
	const [klien] = await db.select().from(client).where(eq(client.id, input.clientId)).limit(1);
	if (!klien) return { status: 422, body: { message: 'Client not found' } };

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
				VALUES (?, 'create project', 'Project', ?, ?, NULL, ?, ?)`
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
		return { status: 500, body: { message: 'Failed to create project' } };
	}

	return { status: 201, body: baru };
}

// Menambah anggota proyek (hanya PM atau Developer); pasangan yang sama tidak bisa dimasukkan dua kali.
export async function addMember(
	d1: D1Database,
	user: AppUser,
	projectId: number,
	userIdBaru: unknown
) {
	const db = getDb(d1);

	if (!(await hasAccess(db, user, projectId))) {
		return { status: 404, body: { message: 'Project not found' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can add members' } };
	}
	if (typeof userIdBaru !== 'number') {
		return { status: 400, body: { message: 'userId is required' } };
	}

	const [target] = await db.select().from(tabelUser).where(eq(tabelUser.id, userIdBaru)).limit(1);
	if (!target || (target.role !== 'PM' && target.role !== 'Developer')) {
		return { status: 422, body: { message: 'Only a PM or Developer can be a member' } };
	}

	const [ada] = await db
		.select()
		.from(projectMember)
		.where(and(eq(projectMember.userId, target.id), eq(projectMember.projectId, projectId)))
		.limit(1);
	if (ada) return { status: 409, body: { message: 'Already a project member' } };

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
					VALUES (?, 'add member', 'Project', ?, ?, NULL, ?, ?)`
				)
				.bind(user.id, projectId, projectId, `${target.name} (${target.role})`, sekarang)
		]);
	} catch {
		return { status: 409, body: { message: 'Already a project member' } };
	}

	return { status: 201, body: { projectId, userId: target.id } };
}
