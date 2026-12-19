import { mkdirSync, writeFileSync } from 'node:fs';
import { hashPassword } from '#lib/server/password.ts';

type SqlValue = string | number | boolean | null;

const PASSWORD_DEMO = 'demo12345';
const AWAL = Date.UTC(2026, 10, 1);

// Tanggal contoh: hari ke-N sejak 1 November 2026 dalam format ISO.
function waktu(hariKe: number): string {
	return new Date(AWAL + hariKe * 24 * 60 * 60 * 1000).toISOString();
}

// Mengubah nilai JavaScript menjadi teks SQL yang aman; tanda kutip di dalam teks digandakan.
function q(nilai: SqlValue): string {
	if (nilai === null) return 'NULL';
	if (typeof nilai === 'number') return String(nilai);
	if (typeof nilai === 'boolean') return nilai ? '1' : '0';
	return "'" + nilai.replaceAll("'", "''") + "'";
}

// Membuat satu perintah INSERT untuk setiap baris data.
function insert(tabel: string, kolom: string[], data: SqlValue[][]): string[] {
	return data.map(
		(baris) => `INSERT INTO ${tabel} (${kolom.join(', ')}) VALUES (${baris.map(q).join(', ')});`
	);
}

const klien = [
	[1, 'Jaya Bakery'],
	[2, 'Senja Cafe']
];

const pengguna = [
	{ id: 1, name: 'Admin Khawarizmi', email: 'admin@example.com', role: 'Admin', clientId: null },
	{ id: 2, name: 'Sinta', email: 'sinta@example.com', role: 'PM', clientId: null },
	{ id: 3, name: 'Budi', email: 'budi@example.com', role: 'Developer', clientId: null },
	{ id: 4, name: 'Andi', email: 'andi@example.com', role: 'Developer', clientId: null },
	{ id: 5, name: 'Bakery Owner', email: 'bakery@example.com', role: 'Client', clientId: 1 },
	{ id: 6, name: 'Cafe Owner', email: 'cafe@example.com', role: 'Client', clientId: 2 }
];

const barisPengguna: SqlValue[][] = [];
for (const p of pengguna) {
	barisPengguna.push([
		p.id,
		p.name,
		p.email,
		await hashPassword(PASSWORD_DEMO),
		p.role,
		p.clientId
	]);
}

const proyek = [
	{ id: 1, name: 'Bakery Website', clientId: 1, deadline: '2026-12-31' },
	{ id: 2, name: 'Bakery Ordering App', clientId: 1, deadline: '2027-01-31' },
	{ id: 3, name: 'Senja Cafe Website', clientId: 2, deadline: '2026-12-31' },
	{ id: 4, name: 'Cafe POS App', clientId: 2, deadline: '2027-01-31' }
];

const klienProyek: Record<number, number> = { 1: 5, 2: 5, 3: 6, 4: 6 };

const anggota = [
	[2, 1],
	[2, 2],
	[2, 3],
	[2, 4],
	[3, 1],
	[3, 2],
	[4, 3],
	[4, 4]
];

const milestone = [
	[1, 1, 'Design complete', '2026-11-20'],
	[2, 1, 'Beta release', '2026-12-15'],
	[3, 3, 'Design complete', '2026-11-25'],
	[4, 3, 'Beta release', '2026-12-20']
];

const tugas = [
	{
		id: 1,
		projectId: 1,
		milestoneId: 1,
		title: 'Build home page',
		assigneeId: 3,
		jalur: ['To Do', 'In Progress', 'In Review', 'Approved']
	},
	{
		id: 2,
		projectId: 1,
		milestoneId: 1,
		title: 'Design product catalog',
		assigneeId: 3,
		jalur: ['To Do', 'In Progress', 'In Review']
	},
	{
		id: 3,
		projectId: 1,
		milestoneId: 2,
		title: 'Integrate order form',
		assigneeId: 3,
		jalur: ['To Do', 'In Progress']
	},
	{
		id: 4,
		projectId: 1,
		milestoneId: 2,
		title: 'Test on mobile',
		assigneeId: null,
		jalur: ['To Do']
	},
	{
		id: 5,
		projectId: 2,
		milestoneId: null,
		title: 'Design ordering flow',
		assigneeId: 3,
		jalur: ['To Do', 'In Progress']
	},
	{
		id: 6,
		projectId: 2,
		milestoneId: null,
		title: 'Build cart page',
		assigneeId: 3,
		jalur: ['To Do']
	},
	{
		id: 7,
		projectId: 2,
		milestoneId: null,
		title: 'Fix button colors',
		assigneeId: 3,
		jalur: ['To Do', 'In Progress', 'In Review', 'Revision']
	},
	{
		id: 8,
		projectId: 3,
		milestoneId: 3,
		title: 'Build menu page',
		assigneeId: 4,
		jalur: ['To Do', 'In Progress', 'In Review', 'Approved']
	},
	{
		id: 9,
		projectId: 3,
		milestoneId: 3,
		title: 'Design reservation page',
		assigneeId: 4,
		jalur: ['To Do', 'In Progress', 'In Review']
	},
	{
		id: 10,
		projectId: 3,
		milestoneId: 4,
		title: 'Add location map',
		assigneeId: 4,
		jalur: ['To Do', 'In Progress']
	},
	{
		id: 11,
		projectId: 3,
		milestoneId: 4,
		title: 'Write about-us content',
		assigneeId: null,
		jalur: ['To Do']
	},
	{
		id: 12,
		projectId: 3,
		milestoneId: 4,
		title: 'Optimize performance',
		assigneeId: 4,
		jalur: ['To Do', 'In Progress', 'In Review', 'Revision']
	},
	{
		id: 13,
		projectId: 4,
		milestoneId: null,
		title: 'Design POS database',
		assigneeId: 4,
		jalur: ['To Do', 'In Progress']
	},
	{
		id: 14,
		projectId: 4,
		milestoneId: null,
		title: 'Build daily report page',
		assigneeId: 4,
		jalur: ['To Do']
	},
	{
		id: 15,
		projectId: 4,
		milestoneId: null,
		title: 'Set up cashier login',
		assigneeId: 4,
		jalur: ['To Do', 'In Progress', 'In Review']
	}
];

const alasanRevisi: Record<number, string> = {
	7: 'Button colors do not match the store branding',
	12: 'The page is still slow to load on mobile'
};

const prioritas = ['High', 'Medium', 'Low'];

const barisTugas: SqlValue[][] = tugas.map((t) => [
	t.id,
	t.projectId,
	t.milestoneId,
	t.title,
	'Sample task: ' + t.title,
	t.jalur[t.jalur.length - 1],
	prioritas[t.id % 3],
	t.assigneeId,
	`2026-12-${String(5 + t.id).padStart(2, '0')}`,
	t.jalur.length
]);

const log: SqlValue[][] = [];
const keputusan: SqlValue[][] = [];
let nomorLog = 1;
let nomorKeputusan = 1;

for (const t of tugas) {
	for (let i = 1; i < t.jalur.length; i++) {
		const dari = t.jalur[i - 1];
		const ke = t.jalur[i];
		const olehKlien = ke === 'Approved' || ke === 'Revision';
		const pelaku = olehKlien ? klienProyek[t.projectId] : (t.assigneeId ?? 2);
		const kapan = waktu(t.id + i);

		log.push([
			nomorLog++,
			pelaku,
			'change task status',
			'Task',
			t.id,
			t.projectId,
			dari,
			ke,
			kapan
		]);

		if (olehKlien) {
			keputusan.push([
				nomorKeputusan++,
				t.id,
				t.projectId,
				pelaku,
				ke,
				ke === 'Revision' ? alasanRevisi[t.id] : null,
				kapan
			]);
		}
	}
}

const komentar = [
	[1, 2, 2, 'Please use real product photos for the catalog.', waktu(3)],
	[2, 2, 3, 'Sure, I am preparing the photos.', waktu(4)],
	[3, 7, 5, 'Please match the colors with the store logo.', waktu(6)],
	[4, 9, 6, 'Can reservations be made for 10 people?', waktu(7)]
];

const notifikasi = [
	[1, 3, 'You have a new task: Integrate order form', false, waktu(5)],
	[2, 5, 'Task ready for review: Design product catalog', false, waktu(6)],
	[3, 4, 'Client requested a revision: Optimize performance', true, waktu(8)]
];

const hapus = [
	'session',
	'notification',
	'activity_log',
	'approval',
	'comment',
	'task',
	'project_member',
	'milestone',
	'project',
	'user',
	'client'
].map((tabel) => `DELETE FROM ${tabel};`);

const sql = [
	...hapus,
	...insert('client', ['id', 'name'], klien),
	...insert('user', ['id', 'name', 'email', 'password_hash', 'role', 'client_id'], barisPengguna),
	...insert(
		'project',
		['id', 'name', 'client_id', 'deadline', 'created_by'],
		proyek.map((p) => [p.id, p.name, p.clientId, p.deadline, 2])
	),
	...insert(
		'project_member',
		['user_id', 'project_id', 'joined_at'],
		anggota.map((a) => [...a, waktu(0)])
	),
	...insert('milestone', ['id', 'project_id', 'title', 'due_date'], milestone),
	...insert(
		'task',
		[
			'id',
			'project_id',
			'milestone_id',
			'title',
			'description',
			'status',
			'priority',
			'assignee_id',
			'due_date',
			'version'
		],
		barisTugas
	),
	...insert('comment', ['id', 'task_id', 'user_id', 'body', 'created_at'], komentar),
	...insert(
		'approval',
		['id', 'task_id', 'project_id', 'client_user_id', 'decision', 'reason', 'created_at'],
		keputusan
	),
	...insert(
		'activity_log',
		[
			'id',
			'actor_id',
			'action',
			'entity_type',
			'entity_id',
			'project_id',
			'before',
			'after',
			'created_at'
		],
		log
	),
	...insert('notification', ['id', 'user_id', 'message', 'is_read', 'created_at'], notifikasi)
];

mkdirSync('.wrangler', { recursive: true });
writeFileSync('.wrangler/seed.sql', sql.join('\n') + '\n');
console.log(`Seed created: ${sql.length} SQL statements in .wrangler/seed.sql`);
