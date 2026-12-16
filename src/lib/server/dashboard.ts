import { asc, inArray } from 'drizzle-orm';
import type { getDb } from './db/index.ts';
import { project, task } from './db/schema.ts';
import { idProyekBerhak } from './tugas.ts';

type Db = ReturnType<typeof getDb>;
type Pengguna = { id: number; role: string; clientId: number | null };

type RingkasProyek = {
	id: number;
	name: string;
	deadline: string;
	jumlahTask: number;
	jumlahApproved: number;
	persenSelesai: number;
};

type RingkasTugas = {
	id: number;
	title: string;
	projectId: number;
	status: string;
	assigneeId: number | null;
	dueDate: string | null;
};

type HasilDashboard = {
	proyek: RingkasProyek[];
	tugasTerlambat: RingkasTugas[];
	pekerjaanAktif: RingkasTugas[];
};

const STATUS_AKTIF: string[] = ['In Progress', 'In Review', 'Revision'];

export async function dashboard(db: Db, user: Pengguna, hariIni: string): Promise<HasilDashboard> {
	const ids = await idProyekBerhak(db, user);
	if (ids.length === 0) return { proyek: [], tugasTerlambat: [], pekerjaanAktif: [] };

	const daftarProyek = await db
		.select()
		.from(project)
		.where(inArray(project.id, ids))
		.orderBy(asc(project.id));
	const semuaTugas = await db
		.select()
		.from(task)
		.where(inArray(task.projectId, ids))
		.orderBy(asc(task.id));

	const proyek = daftarProyek.map((p) => {
		const milik = semuaTugas.filter((t) => t.projectId === p.id);
		const disetujui = milik.filter((t) => t.status === 'Approved').length;

		return {
			id: p.id,
			name: p.name,
			deadline: p.deadline,
			jumlahTask: milik.length,
			jumlahApproved: disetujui,
			persenSelesai: milik.length === 0 ? 0 : Math.round((disetujui / milik.length) * 100)
		};
	});

	const ringkas = (t: (typeof semuaTugas)[number]): RingkasTugas => ({
		id: t.id,
		title: t.title,
		projectId: t.projectId,
		status: t.status,
		assigneeId: t.assigneeId,
		dueDate: t.dueDate
	});

	const tugasTerlambat = semuaTugas
		.filter((t) => t.dueDate !== null && t.dueDate < hariIni && t.status !== 'Approved')
		.map(ringkas);
	const pekerjaanAktif = semuaTugas.filter((t) => STATUS_AKTIF.includes(t.status)).map(ringkas);

	return { proyek, tugasTerlambat, pekerjaanAktif };
}
