import { json } from "@sveltejs/kit";

export function GET({ locals }) {
  if (!locals.user) {
    return json({ pesan: "Belum login" }, { status: 401 });
  }

  const { id, nama, role } = locals.user;
  return json({ id, nama, role });
}