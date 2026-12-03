const perpindahan: Record<string, string[]> = {
  "To Do": ["In Progress"],
  "In Progress": ["In Review"],
  "In Review": ["Approved", "Revision"],
  "Revision": ["In Progress"],
  "Approved": []
};

export function bolehPindah(dari: string, ke: string): boolean {
  return perpindahan[dari]?.includes(ke) ?? false;
}

const aturanRole: Record<string, string[]> = {
  "To Do->In Progress": ["Developer"],
  "In Progress->In Review": ["Developer"],
  "In Review->Approved": [],   // hanya lewat /approve
  "In Review->Revision": [],   // hanya lewat /request-revision
  "Revision->In Progress": ["Developer"]
};

export function bolehOlehRole(role: string, dari: string, ke: string): boolean {
  return aturanRole[dari + "->" + ke]?.includes(role) ?? false;
}
