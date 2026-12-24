// The owner's existing sign-in pattern, carried over unchanged in behaviour (see UPSTREAM.md).
/**
 * A tagged-template SQL helper over node-postgres. It keeps the small part of the postgres.js API
 * the app was written against (sql`…${value}…`, nested fragments, sql(rows) for VALUES lists,
 * sql.json, sql.begin, result.count) while sending one query at a time per connection, which is
 * what Supabase's transaction pooler needs: postgres.js's pipelining hangs behind it.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { Pool, PoolClient, QueryResult } from "pg";

type Runner = Pick<PoolClient, "query">;

export type Rows<T> = T & { count: number };

/** A query that runs when awaited, or inlines into another query when interpolated. */
/**
 * The transaction this async call chain is inside, if any. A query sent through the pool from inside
 * one waits on a second connection: the pool has five, so five such requests at once wait on each
 * other until the connect timeout, and a local PGlite stack, which serves one connection, hangs.
 * Outside production that query throws, naming the fix. `open` turns false at commit or rollback,
 * so work the transaction started and that runs on after it may use the pool.
 */
const transaction = new AsyncLocalStorage<{ open: boolean }>();

export class Query<T> implements PromiseLike<Rows<T>> {
  private readonly run: Runner;
  /** True when `run` is the pool, not a transaction's own connection. */
  private readonly pooled: boolean;
  readonly strings: readonly string[];
  readonly values: readonly unknown[];

  constructor(
    run: Runner,
    pooled: boolean,
    strings: readonly string[],
    values: readonly unknown[],
  ) {
    this.run = run;
    this.pooled = pooled;
    this.strings = strings;
    this.values = values;
  }

  // Being awaitable is the point: `await sql\`…\`` runs the query.
  // biome-ignore lint/suspicious/noThenProperty: a query is deliberately thenable, like a promise
  then<A = Rows<T>, B = never>(
    onFulfilled?: ((value: Rows<T>) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.execute().then(onFulfilled, onRejected);
  }

  private async execute(): Promise<Rows<T>> {
    const { text, params } = compile(this);
    if (this.pooled && transaction.getStore()?.open && process.env.NODE_ENV !== "production")
      throw new Error(
        `A query through the pool inside a transaction waits on a second connection; send it through the transaction (tx) instead: ${text.trim().slice(0, 80)}`,
      );
    const res: QueryResult = await this.run.query({ text, values: params });
    const rows = res.rows as unknown as Rows<T>;
    rows.count = res.rowCount ?? res.rows.length;
    return rows;
  }
}

class ValuesList {
  readonly rows: readonly Record<string, unknown>[];
  readonly columns: readonly string[];
  constructor(rows: readonly Record<string, unknown>[], columns: readonly string[]) {
    this.rows = rows;
    this.columns = columns;
  }
}

class JsonValue {
  readonly value: unknown;
  constructor(value: unknown) {
    this.value = value;
  }
}

export function compile(q: { strings: readonly string[]; values: readonly unknown[] }) {
  const params: unknown[] = [];
  const add = (v: unknown) => {
    params.push(v instanceof JsonValue ? JSON.stringify(v.value) : v);
    return `$${String(params.length)}`;
  };
  const walk = (strings: readonly string[], values: readonly unknown[]): string => {
    let out = strings[0] ?? "";
    values.forEach((v, i) => {
      if (v instanceof Query) out += walk(v.strings, v.values);
      else if (v instanceof ValuesList) {
        const cols = v.columns;
        out += `(${cols.map((c) => `"${c}"`).join(", ")}) values ${v.rows
          .map((r) => `(${cols.map((c) => add(r[c] === undefined ? null : r[c])).join(", ")})`)
          .join(", ")}`;
      } else out += add(v);
      out += strings[i + 1] ?? "";
    });
    return out;
  };
  return { text: walk(q.strings, q.values), params };
}

export interface Sql {
  <T extends readonly object[] = Record<string, unknown>[]>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Query<T>;
  /** A VALUES list for an insert: (col, …) values ($1, …), …. Columns come from the first row unless named. */
  (rows: readonly object[], ...columns: string[]): ValuesList;
  json(value: unknown): JsonValue;
  begin<R>(fn: (tx: Sql) => Promise<R>): Promise<R>;
}

function bind(run: Runner, pool: Pool | null): Sql {
  const sql = ((first: TemplateStringsArray | readonly object[], ...rest: unknown[]) => {
    if (Array.isArray(first) && "raw" in first)
      return new Query(run, pool !== null, first as TemplateStringsArray, rest);
    const rows = first as readonly Record<string, unknown>[];
    const columns = rest.length ? (rest as string[]) : Object.keys(rows[0] ?? {});
    if (!rows.length) throw new Error("sql(rows) needs at least one row");
    return new ValuesList(rows, columns);
  }) as Sql;
  sql.json = (value) => new JsonValue(value);
  sql.begin = async (fn) => {
    if (!pool) throw new Error("Nested transactions aren't supported");
    if (transaction.getStore()?.open && process.env.NODE_ENV !== "production")
      throw new Error(
        "A transaction begun inside another waits on a second connection; use the outer one",
      );
    const client = await pool.connect();
    const store = { open: true };
    let broken = false;
    try {
      await client.query("begin");
      const out = await transaction.run(store, () => fn(bind(client, null)));
      store.open = false;
      await client.query("commit");
      return out;
    } catch (e) {
      store.open = false;
      // The error worth reporting is `e`. If the rollback fails as well, the connection is in an
      // unknown state, so it is destroyed below rather than handed to the next request.
      await client.query("rollback").catch(() => {
        broken = true;
      });
      throw e;
    } finally {
      client.release(broken);
    }
  };
  return sql;
}

export function createSql(pool: Pool): Sql {
  return bind(pool, pool);
}
