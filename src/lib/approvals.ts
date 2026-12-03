export type Keputusan = {
  id: number;
  taskId: number;
  projectId: number;
  clientUserId: number;
  decision: "Approved" | "Revision";
  reason: string | null;
  createdAt: string;
};

const keputusan: Keputusan[] = [];
let nomorBerikut = 1;

export function catatKeputusan(data: Omit<Keputusan, "id" | "createdAt">): Keputusan {
  const baris = Object.freeze({
    ...data,
    id: nomorBerikut++,
    createdAt: new Date().toISOString()
  });
  keputusan.push(baris);
  return baris;
}

export function riwayatKeputusan(taskId: number): Keputusan[] {
  return keputusan
    .filter((k) => k.taskId === taskId)
    .map((k) => ({ ...k }));
}