/**
 * The subset of TypeORM's DataSource surface the app depends on.
 * Kept narrow so request handlers can be tested against a fake without a real database.
 */
export interface Queryable {
  query(sql: string, parameters?: unknown[]): Promise<unknown>;
}
