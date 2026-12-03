import { describe, it, expect } from "vitest";
import { catat, daftarLog } from "#lib/log.ts";

describe("audit log (tantangan A4)", () => {
  it("mencatat siapa, apa, kapan, dan nilai sebelum-sesudah", () => {
    catat({
      actorId: 3,
      action: "ubah status task",
      entityType: "Task",
      entityId: 1,
      projectId: 999,
      before: "To Do",
      after: "In Progress"
    });

    const log = daftarLog(999);

    expect(log.length).toBe(1);
    expect(log[0].actorId).toBe(3);
    expect(log[0].before).toBe("To Do");
    expect(log[0].after).toBe("In Progress");
    expect(typeof log[0].createdAt).toBe("string");
  });

  it("tidak bisa dipalsukan dari luar", () => {
    catat({
      actorId: 3,
      action: "ubah status task",
      entityType: "Task",
      entityId: 1,
      projectId: 998,
      before: "To Do",
      after: "In Progress"
    });

    const log = daftarLog(998);
    log[0].after = "Approved";   // percobaan memalsukan catatan

    expect(daftarLog(998)[0].after).toBe("In Progress");
  });
});