import { sql } from "drizzle-orm";
import type { DbInstance } from "./index";

type ReadTransaction = Parameters<Parameters<DbInstance["transaction"]>[0]>[0];

// Keep the setting and the query on one backend, including through a transaction pooler.
// Leave room in the 30s route budget for checkout, serialization and error handling.
export function boundedRead<T>(
  db: DbInstance,
  read: (tx: ReadTransaction) => Promise<T>,
  timeoutMs = 20_000,
): Promise<T> {
  return db.transaction(async tx => {
    await tx.execute(sql`
      select set_config('statement_timeout',
        least(nullif(setting::int, 0), ${timeoutMs}::int)::text, true)
      from pg_settings where name = 'statement_timeout'
    `);
    return read(tx);
  }, { accessMode: "read only" });
}
