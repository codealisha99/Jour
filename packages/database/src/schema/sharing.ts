import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { user } from './auth.js';
import { days } from './journal.js';

export const shares = sqliteTable(
  'shares',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    shareType: text('share_type').notNull(), // day | month | profile
    dayId: text('day_id').references(() => days.id, { onDelete: 'cascade' }),
    yearMonth: text('year_month'), // YYYY-MM for month-level shares
    publicToken: text('public_token').notNull().unique(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp' }),
  },
  (table) => [index('shares_user_id_idx').on(table.userId)]
);
