const TRANSITIONS: Record<string, string[]> = {
	'To Do': ['In Progress'],
	'In Progress': ['In Review'],
	'In Review': ['Approved', 'Revision'],
	Revision: ['In Progress'],
	Approved: []
};

export function canTransition(dari: string, ke: string): boolean {
	return TRANSITIONS[dari]?.includes(ke) ?? false;
}

const ROLE_RULES: Record<string, string[]> = {
	'To Do->In Progress': ['Developer'],
	'In Progress->In Review': ['Developer'],
	'In Review->Approved': [], // hanya lewat /approve
	'In Review->Revision': [], // hanya lewat /request-revision
	'Revision->In Progress': ['Developer']
};

export function canRoleTransition(role: string, dari: string, ke: string): boolean {
	return ROLE_RULES[dari + '->' + ke]?.includes(role) ?? false;
}
