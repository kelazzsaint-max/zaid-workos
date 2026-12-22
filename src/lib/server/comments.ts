import { asc, eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { comment, user as tabelUser } from './db/schema.ts';
import { getTask } from './tasks.ts';

type Db = ReturnType<typeof getDb>;
type AppUser = { id: number; role: string; clientId: number | null };

const MAX_LENGTH = 2000;

// Daftar komentar satu task beserta nama penulisnya, atau null kalau tidak berhak.
export async function listComments(db: Db, user: AppUser, taskId: number) {
	const t = await getTask(db, user, taskId);
	if (!t) return null;

	return db
		.select({
			id: comment.id,
			taskId: comment.taskId,
			userId: comment.userId,
			author: tabelUser.name,
			body: comment.body,
			createdAt: comment.createdAt
		})
		.from(comment)
		.innerJoin(tabelUser, eq(comment.userId, tabelUser.id))
		.where(eq(comment.taskId, taskId))
		.orderBy(asc(comment.id));
}

// Menulis komentar di task; isi wajib diisi dan maksimal 2000 karakter.
export async function writeComment(db: Db, user: AppUser, taskId: number, content: unknown) {
	const t = await getTask(db, user, taskId);
	if (!t) return { status: 404, body: { message: 'Task not found' } };

	const text = typeof content === 'string' ? content.trim() : '';
	if (text === '') {
		return { status: 400, body: { message: 'body is required' } };
	}
	if (text.length > MAX_LENGTH) {
		return { status: 400, body: { message: `body must be at most ${MAX_LENGTH} characters` } };
	}

	const [next] = await db
		.insert(comment)
		.values({ taskId, userId: user.id, body: text, createdAt: new Date().toISOString() })
		.returning();

	return { status: 201, body: next };
}
