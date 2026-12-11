import { boolean, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { days } from './journal';

export const shares = pgTable(
  'shares',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    shareType: text('share_type').notNull(),
    dayId: text('day_id').references(() => days.id, { onDelete: 'cascade' }),
    yearMonth: text('year_month'),
    publicToken: text('public_token').notNull().unique(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [index('shares_user_id_idx').on(table.userId)]
);
