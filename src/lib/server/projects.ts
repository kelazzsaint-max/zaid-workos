import { and, asc, eq, inArray } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { client, project, projectMember, user as tabelUser } from './db/schema.ts';
import { hasAccess } from './access.ts';
import { allowedProjectIds } from './tasks.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

// Daftar klien untuk Admin dan PM, atau null tanpa sesi.
export async function listClients(db: Db, user: AppUser | null) {
	if (!user) return { status: 401, body: { message: 'Not logged in' } };
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can view clients' } };
	}

	const rows = await db
		.select({ id: client.id, name: client.name })
		.from(client)
		.orderBy(asc(client.id));
	return { status: 200, body: rows };
}

// Daftar pengguna yang dapat menjadi anggota atau assignee. Data Client dan password tidak dikirim.
export async function listUsers(db: Db, user: AppUser | null) {
	if (!user) return { status: 401, body: { message: 'Not logged in' } };
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can view users' } };
	}

	const rows = await db
		.select({ id: tabelUser.id, name: tabelUser.name, role: tabelUser.role })
		.from(tabelUser)
		.where(inArray(tabelUser.role, ['PM', 'Developer']))
		.orderBy(asc(tabelUser.id));
	return { status: 200, body: rows };
}

// Daftar anggota satu proyek. Pemeriksaan akses dilakukan sebelum pemeriksaan role.
export async function listProjectMembers(db: Db, user: AppUser | null, projectId: number) {
	if (!user) return { status: 401, body: { message: 'Not logged in' } };
	if (!(await hasAccess(db, user, projectId))) {
		return { status: 404, body: { message: 'Project not found' } };
	}
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can view project members' } };
	}

	const rows = await db
		.select({
			id: tabelUser.id,
			name: tabelUser.name,
			role: tabelUser.role,
			joinedAt: projectMember.joinedAt
		})
		.from(projectMember)
		.innerJoin(tabelUser, eq(projectMember.userId, tabelUser.id))
		.where(eq(projectMember.projectId, projectId))
		.orderBy(asc(tabelUser.id));
	return { status: 200, body: rows };
}

// Memeriksa teks tanggal berformat YYYY-MM-DD yang benar-benar ada di kalender.
export function isValidDate(text: string): boolean {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
	if (!match) return false;

	const year = Number(match[1]);
	const month = Number(match[2]);
	const day = Number(match[3]);
	const date = new Date(Date.UTC(year, month - 1, day));

	return (
		date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
	);
}

// Menghasilkan tanggal kalender Asia/Jakarta dalam format YYYY-MM-DD.
export function todayInJakarta(now: Date = new Date()): string {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: 'Asia/Jakarta',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(now);
	const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
	return `${values.year}-${values.month}-${values.day}`;
}

// Daftar proyek yang boleh dilihat pengguna.
export async function listProjects(db: Db, user: AppUser) {
	const ids = await allowedProjectIds(db, user);
	if (ids.length === 0) return [];

	return db
		.select({
			id: project.id,
			name: project.name,
			clientId: project.clientId,
			clientName: client.name,
			deadline: project.deadline,
			createdBy: project.createdBy
		})
		.from(project)
		.innerJoin(client, eq(project.clientId, client.id))
		.where(inArray(project.id, ids))
		.orderBy(asc(project.id));
}

// Satu proyek, atau null kalau tidak ada atau bukan hak pengguna.
export async function getProject(db: Db, user: AppUser, id: number) {
	if (!(await hasAccess(db, user, id))) return null;

	const [p] = await db
		.select({
			id: project.id,
			name: project.name,
			clientId: project.clientId,
			clientName: client.name,
			deadline: project.deadline,
			createdBy: project.createdBy
		})
		.from(project)
		.innerJoin(client, eq(project.clientId, client.id))
		.where(eq(project.id, id))
		.limit(1);
	return p ?? null;
}

// Membuat proyek baru (Admin atau PM); kalau pembuatnya PM, ia otomatis menjadi anggota.
export async function createProject(
	d1: D1Database,
	user: AppUser,
	input: { name?: unknown; clientId?: unknown; deadline?: unknown },
	referenceNow: Date = new Date()
) {
	if (user.role !== 'Admin' && user.role !== 'PM') {
		return { status: 403, body: { message: 'Only Admin or PM can create projects' } };
	}

	const name = typeof input.name === 'string' ? input.name.trim() : '';
	const deadline = typeof input.deadline === 'string' ? input.deadline : '';
	if (name === '' || typeof input.clientId !== 'number' || !isValidDate(deadline)) {
		return {
			status: 400,
			body: { message: 'name, clientId, and deadline (YYYY-MM-DD) are required' }
		};
	}
	if (deadline < todayInJakarta(referenceNow)) {
		return {
			status: 422,
			body: { message: 'Deadline cannot be before today' }
		};
	}

	const db = getDb(d1);
	const [clientRow] = await db.select().from(client).where(eq(client.id, input.clientId)).limit(1);
	if (!clientRow) return { status: 422, body: { message: 'Client not found' } };

	const [next] = await db
		.insert(project)
		.values({ name: name, clientId: clientRow.id, deadline, createdBy: user.id })
		.returning();
	const now = new Date().toISOString();

	const statements = [
		d1
			.prepare(
				`INSERT INTO activity_log
					(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
				VALUES (?, 'create project', 'Project', ?, ?, NULL, ?, ?)`
			)
			.bind(user.id, next.id, next.id, name, now)
	];
	if (user.role === 'PM') {
		statements.unshift(
			d1
				.prepare('INSERT INTO project_member (user_id, project_id, joined_at) VALUES (?, ?, ?)')
				.bind(user.id, next.id, now)
		);
	}

	try {
		await d1.batch(statements);
	} catch {
		await db.delete(project).where(eq(project.id, next.id));
		return { status: 500, body: { message: 'Failed to create project' } };
	}

	return { status: 201, body: next };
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

	const [existing] = await db
		.select()
		.from(projectMember)
		.where(and(eq(projectMember.userId, target.id), eq(projectMember.projectId, projectId)))
		.limit(1);
	if (existing) return { status: 409, body: { message: 'Already a project member' } };

	const now = new Date().toISOString();
	try {
		await d1.batch([
			d1
				.prepare('INSERT INTO project_member (user_id, project_id, joined_at) VALUES (?, ?, ?)')
				.bind(target.id, projectId, now),
			d1
				.prepare(
					`INSERT INTO activity_log
						(actor_id, action, entity_type, entity_id, project_id, "before", "after", created_at)
					VALUES (?, 'add member', 'Project', ?, ?, NULL, ?, ?)`
				)
				.bind(user.id, projectId, projectId, `${target.name} (${target.role})`, now)
		]);
	} catch {
		return { status: 409, body: { message: 'Already a project member' } };
	}

	return { status: 201, body: { projectId, userId: target.id } };
}
