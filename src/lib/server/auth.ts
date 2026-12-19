import { eq } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { user } from './db/schema.ts';
import { verifyPassword } from './password.ts';

type Db = ReturnType<typeof getDb>;

// Hash tiruan, supaya email yang tidak terdaftar tetap melewati proses hash yang sama
// dan waktu responsnya tidak membocorkan email mana yang ada.
const HASH_TIRUAN = 'pbkdf2-sha256$100000$' + 'A'.repeat(22) + '==$' + 'A'.repeat(43) + '=';

// Login: mencocokkan email dan password, lalu mengembalikan data pengguna tanpa password, atau null kalau salah.
export async function signIn(db: Db, email: string, password: string) {
	const [baris] = await db.select().from(user).where(eq(user.email, email)).limit(1);

	const cocok = await verifyPassword(password, baris?.passwordHash ?? HASH_TIRUAN);
	if (!baris || !cocok) return null;

	return { id: baris.id, name: baris.name, role: baris.role, clientId: baris.clientId };
}
