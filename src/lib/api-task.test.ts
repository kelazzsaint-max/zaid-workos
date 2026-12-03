import { describe, it, expect } from "vitest";
import { users } from "#lib/users.ts";
import { GET } from "../routes/api/tasks/[id]/+server";

function ambil(id: number, user: any) {
  return GET({ params: { id: String(id) }, locals: { user } } as any);
}

describe("GET /api/tasks/:id (tantangan A1)", () => {
  it("menolak permintaan tanpa login", async () => {
    const res = await ambil(2, null);

    expect(res.status).toBe(401);
  });

  it("menolak Client dari klien lain", async () => {
    // Client2 (users[4]) mengintip task 2, milik proyek klien nomor 1
    const res = await ambil(2, users[4]);

    expect(res.status).toBe(404);
  });

  it("mengizinkan Client pemilik proyek", async () => {
    // Client1 (users[3]) membuka task 2 miliknya sendiri
    const res = await ambil(2, users[3]);

    expect(res.status).toBe(200);
  });
});