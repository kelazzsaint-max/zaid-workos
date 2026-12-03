import { describe, it, expect } from "vitest";
import { catatKeputusan, riwayatKeputusan } from "#lib/approvals.ts";

describe("riwayat keputusan klien (tabel Approval)", () => {
  it("menyimpan keputusan beserta alasannya", () => {
    catatKeputusan({
      taskId: 9001,
      projectId: 1,
      clientUserId: 4,
      decision: "Revision",
      reason: "Warna logo kurang sesuai",
    });

    const riwayat = riwayatKeputusan(9001);

    expect(riwayat.length).toBe(1);
    expect(riwayat[0].decision).toBe("Revision");
    expect(riwayat[0].reason).toBe("Warna logo kurang sesuai");
  });

  it("menambah baris baru, tidak mengubah baris lama", () => {
    catatKeputusan({ taskId: 9002, projectId: 1, clientUserId: 4, decision: "Revision", reason: "Perbaiki judul" });
    catatKeputusan({ taskId: 9002, projectId: 1, clientUserId: 4, decision: "Approved", reason: null });

    const riwayat = riwayatKeputusan(9002);

    expect(riwayat.length).toBe(2);
    expect(riwayat[0].decision).toBe("Revision");
    expect(riwayat[1].decision).toBe("Approved");
  });
});