import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
export const task = sqliteTable('task', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	projectId: integer('project_id')
		.references(() => project.id)
		.notNull(),
	milestoneId: integer('milestone_id').references(() => milestone.id),
	title: text('title').notNull(),
	description: text('description'),
	status: text('status', {
		enum: ['To Do', 'In Progress', 'In Review', 'Approved', 'Revision']
	})
		.notNull()
		.default('To Do'),
	priority: text('priority', { enum: ['Rendah', 'Sedang', 'Tinggi'] })
		.notNull()
		.default('Sedang'),
	assigneeId: integer('assignee_id').references(() => user.id),
	dueDate: text('due_date'),
	version: integer('version').notNull().default(1)
});
export const client = sqliteTable('client', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull()
});

export const user = sqliteTable('user', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	role: text('role', { enum: ['Admin', 'PM', 'Developer', 'Client'] }).notNull(),
	clientId: integer('client_id').references(() => client.id)
});

export const project = sqliteTable('project', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	clientId: integer('client_id')
		.references(() => client.id)
		.notNull(),
	deadline: text('deadline').notNull(),
	createdBy: integer('created_by')
		.references(() => user.id)
		.notNull()
});

export const milestone = sqliteTable('milestone', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	projectId: integer('project_id')
		.references(() => project.id)
		.notNull(),
	title: text('title').notNull(),
	dueDate: text('due_date')
});

export const projectMember = sqliteTable(
	'project_member',
	{
		userId: integer('user_id')
			.references(() => user.id)
			.notNull(),
		projectId: integer('project_id')
			.references(() => project.id)
			.notNull(),
		joinedAt: text('joined_at').notNull()
	},
	(table) => [primaryKey({ columns: [table.userId, table.projectId] })]
);
