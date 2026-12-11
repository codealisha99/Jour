import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Creates an in-memory SQLite database wrapped in a Cloudflare D1Database-compatible
 * interface and applies all Drizzle SQL migrations.
 */
export function createTestD1(): { d1: D1Database; close: () => void } {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');

  const migrationSql = readFileSync(
    resolve(process.cwd(), 'packages/database/migrations/0000_brown_drax.sql'),
    'utf8'
  );

  const statements = migrationSql
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    sqlite.exec(stmt);
  }

  function makeStatement(sql: string, boundParams: unknown[] = []): D1PreparedStatement {
    return {
      bind(...values: unknown[]) {
        return makeStatement(sql, values);
      },
      async first<T = unknown>(colName?: string): Promise<T | null> {
        const row = sqlite.prepare(sql).get(...boundParams) as Record<string, unknown> | undefined;
        if (!row) return null;
        if (colName) return (row[colName] as T) ?? null;
        return row as T;
      },
      async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const info = sqlite.prepare(sql).run(...boundParams);
        return {
          success: true,
          results: [] as T[],
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: info.changes,
            last_row_id: Number(info.lastInsertRowid),
            changed_db: info.changes > 0,
            changes: info.changes,
          },
        };
      },
      async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
        const rows = sqlite.prepare(sql).all(...boundParams) as T[];
        return {
          success: true,
          results: rows,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: rows.length,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0,
          },
        };
      },
      async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]> {
        const stmt = sqlite.prepare(sql).raw(true);
        const rows = stmt.all(...boundParams) as unknown[][];
        if (options?.columnNames) {
          const cols = stmt.columns().map((c) => c.name);
          return [cols, ...rows] as unknown as T[];
        }
        return rows as unknown as T[];
      },
    } as D1PreparedStatement;
  }

  const d1 = {
    prepare(query: string) {
      return makeStatement(query);
    },
    async batch<T = unknown>(statementsList: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      const results: D1Result<T>[] = [];
      for (const s of statementsList) {
        results.push(await s.all<T>());
      }
      return results;
    },
    async exec(query: string): Promise<D1ExecResult> {
      sqlite.exec(query);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    },
    withSession() {
      return d1;
    },
  } as unknown as D1Database;

  return { d1, close: () => sqlite.close() };
}
