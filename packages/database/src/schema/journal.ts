import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { user } from './auth.js';

export const days = sqliteTable(
  'days',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    date: text('date').notNull(), // YYYY-MM-DD user-local date
    title: text('title').notNull().default(''),
    summary: text('summary').notNull().default(''),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  (table) => [
    uniqueIndex('days_user_date_uidx').on(table.userId, table.date),
    index('days_user_id_idx').on(table.userId),
  ]
);

export const sections = sqliteTable(
  'sections',
  {
    id: text('id').primaryKey(),
    dayId: text('day_id')
      .notNull()
      .references(() => days.id, { onDelete: 'cascade' }),
    sectionType: text('section_type').notNull(), // learning | work | memories | media | journal | custom
    title: text('title').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  (table) => [index('sections_day_id_idx').on(table.dayId)]
);

export const notes = sqliteTable(
  'notes',
  {
    id: text('id').primaryKey(),
    sectionId: text('section_id')
      .notNull()
      .references(() => sections.id, { onDelete: 'cascade' }),
    content: text('content').notNull().default(''),
    contentFormat: text('content_format').notNull().default('markdown'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  },
  (table) => [index('notes_section_id_idx').on(table.sectionId)]
);

export const tags = sqliteTable(
  'tags',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    color: text('color').notNull().default('#5B7C99'),
  },
  (table) => [uniqueIndex('tags_user_name_uidx').on(table.userId, table.name)]
);

export const dayTags = sqliteTable(
  'day_tags',
  {
    dayId: text('day_id')
      .notNull()
      .references(() => days.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [primaryKey({ columns: [table.dayId, table.tagId] })]
);
