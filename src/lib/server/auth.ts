import { eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { user } from './db/schema.ts';
import { verifyPassword } from './password.ts';

type Db = ReturnType<typeof getDb>;

// Hash tiruan, supaya email yang tidak terdaftar tetap melewati proses hash yang sama
// dan waktu responsnya tidak membocorkan email mana yang ada.
const DUMMY_HASH = 'pbkdf2-sha256$100000$' + 'A'.repeat(22) + '==$' + 'A'.repeat(43) + '=';

// Login: mencocokkan email dan password, lalu mengembalikan data pengguna tanpa password, atau null kalau salah.
export async function signIn(db: Db, email: string, password: string) {
	const [row] = await db.select().from(user).where(eq(user.email, email)).limit(1);

	const matches = await verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);
	if (!row || !matches) return null;

	return { id: row.id, name: row.name, role: row.role, clientId: row.clientId };
}
