import { describe, it, expect } from "vitest";
import { users } from "#lib/users.ts";
import { GET } from "../routes/api/projects/[id]/activity/+server";

function lihatLog(projectId: number, user: any) {
  return GET({ params: { id: String(projectId) }, locals: { user } } as any);
}

describe("GET /api/projects/:id/activity (tantangan A4)", () => {
  it("menolak permintaan tanpa login", async () => {
    const res = await lihatLog(1, null);

    expect(res.status).toBe(401);
  });

  it("mengizinkan PM anggota proyek", async () => {
    // Sinta (users[1]) ikut proyek 1
    const res = await lihatLog(1, users[1]);

    expect(res.status).toBe(200);
  });

  it("menolak Developer anggota proyek (role tidak cukup)", async () => {
    // Budi (users[2]) ikut proyek 1, tapi bukan Admin atau PM
    const res = await lihatLog(1, users[2]);

    expect(res.status).toBe(403);
  });

  it("menolak Client dari klien lain", async () => {
    // Client2 (users[4]) bukan pemilik proyek 1
    const res = await lihatLog(1, users[4]);

    expect(res.status).toBe(404);
  });
});