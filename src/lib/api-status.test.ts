import { describe, it, expect, beforeEach } from "vitest";
import { tasks } from "#lib/data.ts";
import { users } from "#lib/users.ts";
import { PATCH } from "../routes/api/tasks/[id]/status/+server";
import { daftarLog } from "#lib/log.ts";

// Membuat permintaan palsu, seperti curl tadi
function kirim(id: number, toStatus: string, version: number, user: any = users[2]) {
  const request = new Request("http://localhost/api/tasks/" + id + "/status", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ toStatus, version })
  });
  return PATCH({ params: { id: String(id) }, request, locals: { user } } as any);
}

describe("PATCH /api/tasks/:id/status", () => {
  beforeEach(() => {
    // siapkan data: task 3 berstatus Approved
    tasks.find((t) => t.id === 3)!.status = "Approved";
  });

  it("menolak Approved kembali ke In Progress (skenario ujian)", async () => {
    const res = await kirim(3, "In Progress", 1);

    expect(res.status).toBe(422);
    expect(tasks.find((t) => t.id === 3)!.status).toBe("Approved");
  });

  it("menjawab 404 untuk task yang tidak ada", async () => {
    const res = await kirim(99, "In Progress", 1);

    expect(res.status).toBe(404);
  });

    it("menolak permintaan tanpa login", async () => {
    const res = await kirim(3, "In Progress", 1, null);

    expect(res.status).toBe(401);
  });

});

  describe("update bentrok (tantangan A2)", () => {
  beforeEach(() => {
    // siapkan data: task 1 mulai dari To Do, versi 1
    const t = tasks.find((t) => t.id === 1)!;
    t.status = "To Do";
    t.version = 1;
  });

  it("menerima update dengan version yang cocok dan menaikkan version", async () => {
    const res = await kirim(1, "In Progress", 1);

    expect(res.status).toBe(200);
    expect(tasks.find((t) => t.id === 1)!.version).toBe(2);
  });

  it("menolak update kedua yang memakai version lama", async () => {
    await kirim(1, "In Progress", 1);            // Budi menyimpan lebih dulu
    const res = await kirim(1, "In Review", 1);  // Andi masih memegang versi 1

    expect(res.status).toBe(409);
    expect(tasks.find((t) => t.id === 1)!.status).toBe("In Progress");
  });

});

  describe("aturan role (403)", () => {
  beforeEach(() => {
    const t = tasks.find((t) => t.id === 2)!;
    t.status = "In Review";
    t.version = 1;
  });

  it("menolak Developer yang mencoba approve", async () => {
    const res = await kirim(2, "Approved", 1, users[2]);

    expect(res.status).toBe(403);
    expect(tasks.find((t) => t.id === 2)!.status).toBe("In Review");
  });

  it("menolak Client yang approve lewat pintu status (harus lewat /approve)", async () => {
    const res = await kirim(2, "Approved", 1, users[3]);

    expect(res.status).toBe(403);
    expect(tasks.find((t) => t.id === 2)!.status).toBe("In Review");
  });

});

  describe("isolasi data (tantangan A1)", () => {
  beforeEach(() => {
    const t2 = tasks.find((t) => t.id === 2)!;
    t2.status = "In Review";
    t2.version = 1;

    const t4 = tasks.find((t) => t.id === 4)!;
    t4.status = "In Progress";
    t4.version = 1;
  });

  it("menolak Client dari klien lain", async () => {
    // Client2 (users[4]) mencoba approve task 2, milik proyek klien nomor 1
    const res = await kirim(2, "Approved", 1, users[4]);

    expect(res.status).toBe(404);
    expect(tasks.find((t) => t.id === 2)!.status).toBe("In Review");
  });

  it("menolak Developer yang bukan anggota proyek", async () => {
    // Budi (users[2]) mencoba mengirim task 4 ke review, milik proyek 2 yang tidak ia ikuti
    const res = await kirim(4, "In Review", 1, users[2]);

    expect(res.status).toBe(404);
  });

});

  describe("audit log di pintu status (tantangan A4)", () => {
  beforeEach(() => {
    const t = tasks.find((t) => t.id === 1)!;
    t.status = "To Do";
    t.version = 1;
  });

  it("mencatat perubahan status yang berhasil", async () => {
    const sebelum = daftarLog(1).length;
    const res = await kirim(1, "In Progress", 1, users[2]);
    const log = daftarLog(1);

    expect(res.status).toBe(200);
    expect(log.length).toBe(sebelum + 1);

    const terakhir = log[log.length - 1];
    expect(terakhir.actorId).toBe(3);
    expect(terakhir.before).toBe("To Do");
    expect(terakhir.after).toBe("In Progress");
  });

  it("tidak mencatat permintaan yang ditolak", async () => {
    const sebelum = daftarLog(1).length;
    const res = await kirim(1, "Approved", 1, users[2]);   // To Do langsung ke Approved

    expect(res.status).toBe(422);
    expect(daftarLog(1).length).toBe(sebelum);
  });

});