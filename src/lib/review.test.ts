import { describe, it, expect, beforeEach } from "vitest";
import { tasks } from "#lib/data.ts";
import { users } from "#lib/users.ts";
import { putuskan } from "#lib/review.ts";
import { riwayatKeputusan } from "#lib/approvals.ts";

describe("review klien (approve dan minta revisi)", () => {
  beforeEach(() => {
    const t = tasks.find((t) => t.id === 2)!;
    t.status = "In Review";
    t.version = 1;
  });

  it("Client pemilik proyek bisa approve", () => {
    const sebelum = riwayatKeputusan(2).length;
    const hasil = putuskan(users[3], 2, "Approved", 1, null);

    expect(hasil.status).toBe(200);
    expect(tasks.find((t) => t.id === 2)!.status).toBe("Approved");
    expect(riwayatKeputusan(2).length).toBe(sebelum + 1);
  });

  it("minta revisi tanpa alasan ditolak", () => {
    const hasil = putuskan(users[3], 2, "Revision", 1, "");

    expect(hasil.status).toBe(422);
    expect(tasks.find((t) => t.id === 2)!.status).toBe("In Review");
  });

  it("minta revisi dengan alasan diterima", () => {
    const hasil = putuskan(users[3], 2, "Revision", 1, "Warna logo kurang sesuai");

    expect(hasil.status).toBe(200);
    expect(tasks.find((t) => t.id === 2)!.status).toBe("Revision");
  });

  it("Developer tidak boleh approve", () => {
    const hasil = putuskan(users[2], 2, "Approved", 1, null);

    expect(hasil.status).toBe(403);
  });

  it("Client dari klien lain tidak boleh", () => {
    const hasil = putuskan(users[4], 2, "Approved", 1, null);

    expect(hasil.status).toBe(404);
  });
});