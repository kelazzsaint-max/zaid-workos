// Peta alur status: dari status apa boleh pindah ke status mana saja (tantangan A3).
const TRANSITIONS: Record<string, string[]> = {
	'To Do': ['In Progress'],
	'In Progress': ['In Review'],
	'In Review': ['Approved', 'Revision'],
	Revision: ['In Progress'],
	Approved: []
};

// Menjawab true kalau perpindahan status dari satu status ke status lain ada di peta alur.
export function canTransition(dari: string, ke: string): boolean {
	return TRANSITIONS[dari]?.includes(ke) ?? false;
}

// Aturan role: perpindahan status tertentu hanya boleh dilakukan role tertentu.
const ROLE_RULES: Record<string, string[]> = {
	'To Do->In Progress': ['Developer'],
	'In Progress->In Review': ['Developer'],
	'In Review->Approved': [], // hanya lewat /approve
	'In Review->Revision': [], // hanya lewat /request-revision
	'Revision->In Progress': ['Developer']
};

// Menjawab true kalau role ini boleh melakukan perpindahan status tersebut.
export function canRoleTransition(role: string, dari: string, ke: string): boolean {
	return ROLE_RULES[dari + '->' + ke]?.includes(role) ?? false;
}
