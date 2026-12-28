import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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
	priority: text('priority', { enum: ['Low', 'Medium', 'High'] })
		.notNull()
		.default('Medium'),
	assigneeId: integer('assignee_id').references(() => user.id),
	dueDate: text('due_date'),
	version: integer('version').notNull().default(1)
});

export const comment = sqliteTable('comment', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	taskId: integer('task_id')
		.references(() => task.id)
		.notNull(),
	userId: integer('user_id')
		.references(() => user.id)
		.notNull(),
	body: text('body').notNull(),
	createdAt: text('created_at').notNull()
});

export const approval = sqliteTable('approval', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	taskId: integer('task_id')
		.references(() => task.id)
		.notNull(),
	projectId: integer('project_id')
		.references(() => project.id)
		.notNull(),
	clientUserId: integer('client_user_id')
		.references(() => user.id)
		.notNull(),
	decision: text('decision', { enum: ['Approved', 'Revision'] }).notNull(),
	reason: text('reason'),
	createdAt: text('created_at').notNull()
});

export const activityLog = sqliteTable('activity_log', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	actorId: integer('actor_id')
		.references(() => user.id)
		.notNull(),
	action: text('action').notNull(),
	entityType: text('entity_type').notNull(),
	entityId: integer('entity_id').notNull(),
	projectId: integer('project_id')
		.references(() => project.id)
		.notNull(),
	before: text('before'),
	after: text('after'),
	createdAt: text('created_at').notNull()
});

export const notification = sqliteTable('notification', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	userId: integer('user_id')
		.references(() => user.id)
		.notNull(),
	message: text('message').notNull(),
	isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
	createdAt: text('created_at').notNull()
});

export const session = sqliteTable('session', {
	id: text('id').primaryKey(),
	userId: integer('user_id')
		.references(() => user.id)
		.notNull(),
	createdAt: text('created_at').notNull(),
	expiresAt: text('expires_at').notNull()
});

export const loginAttempt = sqliteTable(
	'login_attempt',
	{
		email: text('email').notNull(),
		ip: text('ip').notNull(),
		attempts: integer('attempts').notNull().default(0),
		windowStart: text('window_start').notNull()
	},
	(table) => [primaryKey({ columns: [table.email, table.ip] })]
);
