import { describe, it, expect } from 'vitest';
import { canTransition } from './status';

describe('alur status task', () => {
	it('mengizinkan To Do ke In Progress', () => {
		expect(canTransition('To Do', 'In Progress')).toBe(true);
	});

	it('menolak To Do langsung ke Approved', () => {
		expect(canTransition('To Do', 'Approved')).toBe(false);
	});

	it('menolak Approved kembali ke In Progress', () => {
		expect(canTransition('Approved', 'In Progress')).toBe(false);
	});

	it('mengizinkan In Progress ke In Review', () => {
		expect(canTransition('In Progress', 'In Review')).toBe(true);
	});

	it('mengizinkan In Review ke Approved', () => {
		expect(canTransition('In Review', 'Approved')).toBe(true);
	});

	it('mengizinkan In Review ke Revision', () => {
		expect(canTransition('In Review', 'Revision')).toBe(true);
	});

	it('mengizinkan Revision kembali ke In Progress', () => {
		expect(canTransition('Revision', 'In Progress')).toBe(true);
	});

	it('menolak Revision langsung ke Approved', () => {
		expect(canTransition('Revision', 'Approved')).toBe(false);
	});

	it('menolak In Progress langsung ke Approved', () => {
		expect(canTransition('In Progress', 'Approved')).toBe(false);
	});

	it('menolak Approved ke Revision', () => {
		expect(canTransition('Approved', 'Revision')).toBe(false);
	});

	it('menolak status yang tidak ada di alur ke Approved', () => {
		expect(canTransition('Archived', 'Approved')).toBe(false);
	});
});
