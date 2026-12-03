export type CatatanLog = {
  id: number;
  actorId: number;
  action: string;
  entityType: string;
  entityId: number;
  projectId: number;
  before: string;
  after: string;
  createdAt: string;
};

const catatan: CatatanLog[] = [];
let nomorBerikut = 1;

export function catat(data: Omit<CatatanLog, "id" | "createdAt">): CatatanLog {
  const baris = Object.freeze({
    ...data,
    id: nomorBerikut++,
    createdAt: new Date().toISOString()
  });
  catatan.push(baris);
  return baris;
}

export function daftarLog(projectId?: number): CatatanLog[] {
  return catatan
    .filter((c) => projectId === undefined || c.projectId === projectId)
    .map((c) => ({ ...c }));
}