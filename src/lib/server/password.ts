const ITERASI = 100_000;
const PANJANG_HASH = 32;

function keBase64(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes));
}

function dariBase64(teks: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(atob(teks), (c) => c.charCodeAt(0));
}

// Mengacak password bersama salt dengan PBKDF2-SHA256 dan mengembalikan byte hasilnya.
async function turunkan(
	password: string,
	salt: Uint8Array<ArrayBuffer>,
	iterasi: number
): Promise<Uint8Array<ArrayBuffer>> {
	const kunci = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(password),
		'PBKDF2',
		false,
		['deriveBits']
	);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iterasi },
		kunci,
		PANJANG_HASH * 8
	);
	return new Uint8Array(bits);
}

// Membuat hash untuk disimpan dengan format pbkdf2-sha256$iterasi$salt$hash; password asli tidak ikut tersimpan.
export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await turunkan(password, salt, ITERASI);
	return `pbkdf2-sha256$${ITERASI}$${keBase64(salt)}$${keBase64(hash)}`;
}

// Memeriksa password terhadap hash tersimpan; perbandingannya tidak berhenti di selisih pertama supaya waktunya tidak membocorkan apa pun.
export async function verifyPassword(password: string, tersimpan: string): Promise<boolean> {
	const bagian = tersimpan.split('$');
	if (bagian.length !== 4 || bagian[0] !== 'pbkdf2-sha256') return false;

	const iterasi = Number(bagian[1]);
	if (!Number.isInteger(iterasi) || iterasi < 1 || iterasi > ITERASI) return false;

	const salt = dariBase64(bagian[2]);
	const hashTersimpan = dariBase64(bagian[3]);
	const hashBaru = await turunkan(password, salt, iterasi);

	if (hashBaru.length !== hashTersimpan.length) return false;

	let selisih = 0;
	for (let i = 0; i < hashBaru.length; i++) {
		selisih |= hashBaru[i] ^ hashTersimpan[i];
	}
	return selisih === 0;
}
