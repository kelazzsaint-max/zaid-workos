import { projects } from "#lib/projects.ts";

export function punyaAkses(
  user: { id: number; role: string; clientId: number | null },
  projectId: number
): boolean {
  const project = projects.find((p) => p.id === projectId);
  if (!project) return false;

  if (user.role === "Admin") return true;
  if (user.role === "Client") return user.clientId === project.clientId;

  return project.anggota.includes(user.id);
}