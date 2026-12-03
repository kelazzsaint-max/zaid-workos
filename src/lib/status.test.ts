import { describe, it, expect } from "vitest";
import { bolehPindah } from "./status";

describe("alur status task", () => {
  it("mengizinkan To Do ke In Progress", () => {
    expect(bolehPindah("To Do", "In Progress")).toBe(true);
  });

  it("menolak To Do langsung ke Approved", () => {
    expect(bolehPindah("To Do", "Approved")).toBe(false);
  });

  it("menolak Approved kembali ke In Progress", () => {
    expect(bolehPindah("Approved", "In Progress")).toBe(false);
  });

  it("mengizinkan In Progress ke In Review", () => {
    expect(bolehPindah("In Progress", "In Review")).toBe(true);
  });

  it("mengizinkan In Review ke Approved", () => {
    expect(bolehPindah("In Review", "Approved")).toBe(true);
  });

  it("mengizinkan In Review ke Revision", () => {
    expect(bolehPindah("In Review", "Revision")).toBe(true);
  });

  it("mengizinkan Revision kembali ke In Progress", () => {
    expect(bolehPindah("Revision", "In Progress")).toBe(true);
  });

  it("menolak Revision langsung ke Approved", () => {
    expect(bolehPindah("Revision", "Approved")).toBe(false);
  });

  it("menolak In Progress langsung ke Approved", () => {
    expect(bolehPindah("In Progress", "Approved")).toBe(false);
  });

  it("menolak Approved ke Revision", () => {
    expect(bolehPindah("Approved", "Revision")).toBe(false);
  });

  it("menolak Tidur ke Approved", () => {
    expect(bolehPindah("Tidur", "Approved")).toBe(false);
  });

});