import { and, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { project, projectMember } from './db/schema.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

// Inti isolasi data (A1): apakah pengguna berhak atas proyek ini? Admin semua, Client hanya proyek klien-nya, PM dan Developer hanya proyek yang diikuti.
export async function hasAccess(db: Db, user: AppUser, projectId: number): Promise<boolean> {
	const [p] = await db.select().from(project).where(eq(project.id, projectId)).limit(1);
	if (!p) return false;

	if (user.role === 'Admin') return true;
	if (user.role === 'Client') return user.clientId === p.clientId;

	const [membership] = await db
		.select()
		.from(projectMember)
		.where(and(eq(projectMember.userId, user.id), eq(projectMember.projectId, projectId)))
		.limit(1);

	return membership !== undefined;
}
