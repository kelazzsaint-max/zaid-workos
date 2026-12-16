import { and, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { project, projectMember } from './db/schema.ts';

type Db = ReturnType<typeof getDb>;
type Pengguna = { id: number; role: string; clientId: number | null };

export async function punyaAkses(db: Db, user: Pengguna, projectId: number): Promise<boolean> {
	const [p] = await db.select().from(project).where(eq(project.id, projectId)).limit(1);
	if (!p) return false;

	if (user.role === 'Admin') return true;
	if (user.role === 'Client') return user.clientId === p.clientId;

	const [anggota] = await db
		.select()
		.from(projectMember)
		.where(and(eq(projectMember.userId, user.id), eq(projectMember.projectId, projectId)))
		.limit(1);

	return anggota !== undefined;
}
