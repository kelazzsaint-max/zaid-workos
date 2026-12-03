import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const task = sqliteTable('task', {
	id: text('id')
		.primaryKey()
		.$defaultFn(() => crypto.randomUUID()),
	title: text('title').notNull(),
	priority: integer('priority').notNull().default(1)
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
