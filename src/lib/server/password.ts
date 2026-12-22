const ITERATIONS = 100_000;
const HASH_LENGTH = 32;

function toBase64(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes));
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

// Mengacak password bersama salt dengan PBKDF2-SHA256 dan mengembalikan byte hasilnya.
async function deriveHash(
	password: string,
	salt: Uint8Array<ArrayBuffer>,
	iterations: number
): Promise<Uint8Array<ArrayBuffer>> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(password),
		'PBKDF2',
		false,
		['deriveBits']
	);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iterations },
		key,
		HASH_LENGTH * 8
	);
	return new Uint8Array(bits);
}

// Membuat hash untuk disimpan dengan format pbkdf2-sha256$iterasi$salt$hash; password asli tidak ikut tersimpan.
export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await deriveHash(password, salt, ITERATIONS);
	return `pbkdf2-sha256$${ITERATIONS}$${toBase64(salt)}$${toBase64(hash)}`;
}

// Memeriksa password terhadap hash tersimpan; perbandingannya tidak berhenti di selisih pertama supaya waktunya tidak membocorkan apa pun.
export async function verifyPassword(password: string, saved: string): Promise<boolean> {
	const parts = saved.split('$');
	if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') return false;

	const iterations = Number(parts[1]);
	if (!Number.isInteger(iterations) || iterations < 1 || iterations > ITERATIONS) return false;

	const salt = fromBase64(parts[2]);
	const storedHash = fromBase64(parts[3]);
	const newHash = await deriveHash(password, salt, iterations);

	if (newHash.length !== storedHash.length) return false;

	let diff = 0;
	for (let i = 0; i < newHash.length; i++) {
		diff |= newHash[i] ^ storedHash[i];
	}
	return diff === 0;
}
