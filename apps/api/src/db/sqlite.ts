/**
 * The SQLite client over Bun's built-in `bun:sqlite` (ADR 0019; it replaces `@libsql/client`).
 *
 * WHY NOT `drizzle-orm/bun-sqlite`. That driver is synchronous: its `transaction(async (tx) => …)` commits as soon as
 * the callback returns its promise, before the work inside it has run. Every transaction of this app is asynchronous
 * (`Database.transaction` in `src/db/database.ts`), so it would lose atomicity without an error. This client keeps the
 * asynchronous interface of `@libsql/client` that drizzle's `libsql` session speaks, and its connection rules:
 *
 * - A POOL per client. A statement borrows an idle connection for the length of the call; a transaction keeps its own
 *   until it settles, so a statement of another request never runs inside someone else's transaction. An in-memory
 *   database has exactly one connection (a second one would be a different, empty database).
 * - `transaction()` and a `"write"` batch start with `BEGIN IMMEDIATE`.
 * - SQLite has one writer, and its own wait for the lock (`busy_timeout`) BLOCKS the thread: against a transaction of
 *   this very process it would stop the event loop the transaction needs to finish, and both would fail after the full
 *   timeout. So this client's write transactions take turns (`WriteTurns`), and a statement refused because one of them
 *   is open runs again once it has settled. Only another process's lock is waited for inside SQLite.
 * - EVERY connection gets `foreign_keys = ON` and the busy timeout when it is opened. libSQL compiled foreign keys on;
 *   `bun:sqlite` starts with them OFF, and every `onDelete` of the schema depends on them.
 * - Integers are read as BigInt and refused beyond the safe range rather than rounded; a BLOB comes back as an
 *   `ArrayBuffer` (drizzle turns it into a `Buffer`).
 * - An error is `<BASE CODE>: <SQLite's message>` with `code`, `extendedCode` and `rawCode`; `isUniqueViolation`
 *   (`src/core/services/auth/users.ts`) reads the message.
 *
 * Imports only `node:` builtins and `bun:sqlite`: `scripts/migrate-legacy.ts` and the tests load it on its own.
 */
import { Database as Connection, type SQLQueryBindings } from "bun:sqlite";
import { fileURLToPath } from "node:url";

export type Value = null | string | number | bigint | ArrayBuffer;
export type InValue = Value | boolean | Uint8Array | Date;
export type InArgs = ReadonlyArray<InValue> | Readonly<Record<string, InValue>>;
export type InStatement = string | { readonly sql: string; readonly args?: InArgs };
export type TransactionMode = "write" | "read" | "deferred";

/** One row: the values by index and, enumerable, by column name (the first of two equal names wins). */
export interface Row {
  readonly length: number;
  [index: number]: Value;
  [name: string]: Value;
}

export interface ResultSet {
  readonly columns: string[];
  readonly rows: Row[];
  /** Rows changed by a statement that returns no data; 0 for one that does (a `RETURNING` clause included). */
  readonly rowsAffected: number;
  readonly lastInsertRowid: bigint | undefined;
}

export interface Transaction {
  execute(statement: InStatement): Promise<ResultSet>;
  batch(statements: ReadonlyArray<InStatement>): Promise<ResultSet[]>;
  executeMultiple(sql: string): Promise<void>;
  commit(): Promise<void>;
  rollback(): Promise<void>;
  close(): void;
  readonly closed: boolean;
}

export interface Client {
  execute(statement: InStatement): Promise<ResultSet>;
  /** All statements in one transaction; the first failure rolls everything back. */
  batch(statements: ReadonlyArray<InStatement>, mode?: TransactionMode): Promise<ResultSet[]>;
  /** `batch` with foreign keys off, for DDL that rebuilds a table (what drizzle's migrator calls). */
  migrate(statements: ReadonlyArray<InStatement>): Promise<ResultSet[]>;
  transaction(mode?: TransactionMode): Promise<Transaction>;
  /** A script of several statements, without arguments and without a transaction of its own. */
  executeMultiple(sql: string): Promise<void>;
  close(): void;
  readonly closed: boolean;
  readonly protocol: "file";
}

export interface ClientConfig {
  /** `file:<path>` (relative, absolute or `file:///…`) or `file::memory:`. */
  readonly url: string;
  /** Busy timeout of every connection in ms (default 0: a locked database fails at once). */
  readonly timeout?: number;
  /** Most connections open at the same time (default 20; an in-memory database always has one). */
  readonly concurrency?: number;
}

const BEGIN: Record<TransactionMode, string> = {
  write: "BEGIN IMMEDIATE",
  read: "BEGIN DEFERRED",
  deferred: "BEGIN DEFERRED",
};

/** A statement that only reads: under WAL it never waits for a writer. Anything unsure (`WITH …`) counts as a write. */
const READS = /^\s*(?:select|pragma|explain)\b/i;

/** SQLite's primary result codes this app can meet; anything else is `SQLITE_UNKNOWN_<n>`. */
const BASE_CODES: Record<number, string> = {
  1: "SQLITE_ERROR",
  3: "SQLITE_PERM",
  4: "SQLITE_ABORT",
  5: "SQLITE_BUSY",
  6: "SQLITE_LOCKED",
  7: "SQLITE_NOMEM",
  8: "SQLITE_READONLY",
  9: "SQLITE_INTERRUPT",
  10: "SQLITE_IOERR",
  11: "SQLITE_CORRUPT",
  13: "SQLITE_FULL",
  14: "SQLITE_CANTOPEN",
  17: "SQLITE_SCHEMA",
  18: "SQLITE_TOOBIG",
  19: "SQLITE_CONSTRAINT",
  20: "SQLITE_MISMATCH",
  21: "SQLITE_MISUSE",
  25: "SQLITE_RANGE",
  26: "SQLITE_NOTADB",
};

export interface SqliteClientError extends Error {
  /** The primary code (`SQLITE_CONSTRAINT`), or this client's own (`CLIENT_CLOSED`, `TRANSACTION_CLOSED`, …). */
  readonly code: string;
  /** SQLite's extended code (`SQLITE_CONSTRAINT_UNIQUE`). */
  readonly extendedCode?: string;
  readonly rawCode?: number;
}

function clientError(
  code: string,
  message: string,
  extra?: { extendedCode: string; rawCode: number; cause: unknown },
): SqliteClientError {
  const error = new Error(`${code}: ${message}`, extra === undefined ? undefined : { cause: extra.cause });
  return Object.assign(error, {
    name: "SqliteClientError",
    code,
    ...(extra === undefined ? {} : { extendedCode: extra.extendedCode, rawCode: extra.rawCode }),
  });
}

/** Maps a `bun:sqlite` error; anything else (a `RangeError` of an argument) passes through unchanged. */
function mapError(error: unknown): unknown {
  if (!(error instanceof Error) || error.name !== "SQLiteError") return error;
  const { errno, code } = error as Error & { errno?: number; code?: string };
  const rawCode = errno ?? 1;
  const base = BASE_CODES[rawCode & 0xff] ?? `SQLITE_UNKNOWN_${rawCode & 0xff}`;
  return clientError(base, error.message, { extendedCode: code ?? base, rawCode, cause: error });
}

function toBinding(value: InValue): SQLQueryBindings {
  switch (typeof value) {
    case "number":
      if (!Number.isFinite(value)) throw new RangeError("Only finite numbers can be passed as arguments");
      return value;
    case "boolean":
      return value ? 1 : 0;
    case "undefined":
      throw new TypeError("undefined cannot be passed as argument to the database");
    case "object":
      if (value instanceof ArrayBuffer) return new Uint8Array(value);
      if (value instanceof Date) return value.valueOf();
      return value;
    default:
      return value;
  }
}

function fromSql(value: unknown): Value {
  if (typeof value === "bigint") {
    if (value < BigInt(Number.MIN_SAFE_INTEGER) || value > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw new RangeError("Received integer which cannot be safely represented as a JavaScript number");
    }
    return Number(value);
  }
  if (value instanceof Uint8Array) return value.slice().buffer;
  return value as Value;
}

function toRow(values: readonly unknown[], columns: readonly string[]): Row {
  const row = {} as Row;
  Object.defineProperty(row, "length", { value: values.length });
  for (let index = 0; index < values.length; index += 1) {
    const value = fromSql(values[index]);
    Object.defineProperty(row, index, { value });
    const column = columns[index]!;
    if (!Object.hasOwn(row, column)) {
      Object.defineProperty(row, column, { value, enumerable: true, configurable: true, writable: true });
    }
  }
  return row;
}

/** `:id`, `@id` and `$id` in the SQL all match a plain `id` key, as in libSQL. */
function namedBindings(args: Readonly<Record<string, InValue>>): Record<string, SQLQueryBindings> {
  return Object.fromEntries(
    Object.entries(args).map(([name, value]) => [name.replace(/^[:@$]/, ""), toBinding(value)]),
  );
}

function run(connection: Connection, input: InStatement): ResultSet {
  const { sql, args = [] } = typeof input === "string" ? { sql: input } : input;
  const bindings: SQLQueryBindings[] = Array.isArray(args)
    ? args.map(toBinding)
    : [namedBindings(args as Readonly<Record<string, InValue>>) as SQLQueryBindings];
  try {
    const statement = connection.prepare(sql);
    try {
      const columns = [...statement.columnNames];
      if (columns.length > 0) {
        const rows = statement.values(...bindings).map((values) => toRow(values, columns));
        return { columns, rows, rowsAffected: 0, lastInsertRowid: undefined };
      }
      const info = statement.run(...bindings);
      return { columns, rows: [], rowsAffected: Number(info.changes), lastInsertRowid: BigInt(info.lastInsertRowid) };
    } finally {
      // An unfinalized statement would keep the file (and its WAL) open after `close()`.
      statement.finalize();
    }
  } catch (error) {
    throw mapError(error);
  }
}

function runScript(connection: Connection, sql: string): void {
  try {
    connection.run(sql);
  } catch (error) {
    throw mapError(error);
  }
}

/** The path of a `file:` URL, percent-decoded; `":memory:"` for an in-memory database. */
function pathOf(url: string): string {
  if (!/^file:/i.test(url)) {
    throw clientError("URL_SCHEME_NOT_SUPPORTED", `only a file: database is supported, not ${url.split(":")[0]}:`);
  }
  const rest = url.slice("file:".length);
  if (rest.startsWith(":memory:") || rest === "") return ":memory:";
  return rest.startsWith("//") ? fileURLToPath(url) : decodeURIComponent(rest);
}

interface Waiter {
  readonly forTransaction: boolean;
  readonly resolve: (connection: Connection) => void;
  readonly reject: (error: unknown) => void;
}

/**
 * Whose turn it is to write, among the transactions of one client. Every wait ends after the client's busy timeout with
 * the `SQLITE_BUSY` SQLite would have answered: a transaction that waits on itself (a statement of the root client
 * inside its callback) fails instead of hanging.
 */
class WriteTurns {
  #open = false;
  readonly #waiting: Array<{ readonly takesTurn: boolean; readonly go: () => void }> = [];

  constructor(private readonly timeout: number) {}

  get open(): boolean {
    return this.#open;
  }

  /** Waits for the open transaction; with `takesTurn` the caller is the next one and must call `end`. */
  async #wait(takesTurn: boolean, deadline: number): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const waiter = {
        takesTurn,
        go: () => {
          clearTimeout(timer);
          resolve();
        },
      };
      const timer = setTimeout(
        () => {
          this.#waiting.splice(this.#waiting.indexOf(waiter), 1);
          reject(clientError("SQLITE_BUSY", "database is locked"));
        },
        Math.max(0, deadline - performance.now()),
      );
      this.#waiting.push(waiter);
    });
  }

  async begin(): Promise<void> {
    if (this.#open) await this.#wait(true, this.deadline());
    this.#open = true;
  }

  deadline(): number {
    return performance.now() + this.timeout;
  }

  async settled(deadline: number): Promise<void> {
    if (this.#open) await this.#wait(false, deadline);
  }

  /** The turn is over: every statement that waited runs again, then the next transaction has its turn. */
  end(): void {
    const next = this.#waiting.findIndex((waiter) => waiter.takesTurn);
    // `#open` stays true when a transaction follows, so nobody gets in between.
    this.#open = next !== -1;
    for (const waiter of this.#waiting.splice(0, next === -1 ? this.#waiting.length : next + 1)) waiter.go();
  }
}

class ConnectionPool {
  readonly #idle: Connection[] = [];
  readonly #borrowed = new Set<Connection>();
  readonly #inTransaction = new Set<Connection>();
  readonly #waiters: Waiter[] = [];
  closed = false;

  constructor(
    private readonly path: string,
    private readonly timeout: number,
    private readonly limit: number,
  ) {}

  #open(): Connection {
    try {
      const connection = new Connection(this.path, { create: true, readwrite: true, safeIntegers: true, strict: true });
      connection.run("PRAGMA foreign_keys = ON");
      connection.run(`PRAGMA busy_timeout = ${Math.trunc(this.timeout)}`);
      return connection;
    } catch (error) {
      throw mapError(error);
    }
  }

  /** Opens one connection ahead of the first use. Throws when the file cannot be opened. */
  openFirst(): void {
    this.#idle.push(this.#open());
  }

  #lend(connection: Connection, forTransaction: boolean): Connection {
    this.#borrowed.add(connection);
    if (forTransaction) this.#inTransaction.add(connection);
    return connection;
  }

  async acquire(forTransaction = false): Promise<Connection> {
    if (this.closed) throw clientError("CLIENT_CLOSED", "The client is closed");
    const idle = this.#idle.pop();
    if (idle !== undefined) return this.#lend(idle, forTransaction);
    if (this.#borrowed.size < this.limit) return this.#lend(this.#open(), forTransaction);
    // Waiting for a connection every one of which an open transaction holds could wait on the caller itself.
    if (this.#inTransaction.size >= this.limit) {
      throw clientError("TRANSACTION_ACTIVE", "Every connection of this client is held by an open transaction");
    }
    return new Promise((resolve, reject) => this.#waiters.push({ forTransaction, resolve, reject }));
  }

  release(connection: Connection): void {
    if (!this.#borrowed.delete(connection)) return; // closed together with the pool
    this.#inTransaction.delete(connection);
    let usable: Connection | undefined = connection;
    try {
      if (connection.inTransaction) connection.run("ROLLBACK");
    } catch {
      // Closing rolls back too. The statement that led here has already reported what went wrong.
      connection.close();
      usable = undefined;
    }
    const waiter = this.#waiters.shift();
    if (waiter === undefined) {
      if (usable !== undefined) this.#idle.push(usable);
      return;
    }
    try {
      waiter.resolve(this.#lend(usable ?? this.#open(), waiter.forTransaction));
    } catch (error) {
      waiter.reject(error);
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const connection of [...this.#idle, ...this.#borrowed]) connection.close();
    this.#idle.length = 0;
    this.#borrowed.clear();
    this.#inTransaction.clear();
    for (const waiter of this.#waiters.splice(0)) waiter.reject(clientError("CLIENT_CLOSED", "The client is closed"));
  }
}

/**
 * Opens a client. The first connection is opened here, so a path that cannot be opened throws at once; a relative
 * path resolves against `process.cwd()`.
 */
export function createClient(config: ClientConfig): Client {
  const path = pathOf(config.url);
  const pool = new ConnectionPool(
    path,
    config.timeout ?? 0,
    path === ":memory:" ? 1 : Math.max(1, config.concurrency ?? 20),
  );

  const timeout = Math.trunc(config.timeout ?? 0);
  const turns = new WriteTurns(timeout);

  const using = async <A>(work: (connection: Connection) => A): Promise<A> => {
    const connection = await pool.acquire();
    try {
      return work(connection);
    } finally {
      pool.release(connection);
    }
  };

  /** `using` for work that leaves nothing behind when it fails, so it may run again after an open transaction. */
  const usingAgain = async <A>(work: (connection: Connection) => A): Promise<A> => {
    const deadline = turns.deadline();
    for (;;) {
      if (!turns.open) return using(work);
      try {
        return await using((connection) => {
          connection.run("PRAGMA busy_timeout = 0");
          try {
            return work(connection);
          } finally {
            connection.run(`PRAGMA busy_timeout = ${timeout}`);
          }
        });
      } catch (error) {
        if ((error as Partial<SqliteClientError>).code !== "SQLITE_BUSY" || performance.now() >= deadline) throw error;
      }
      await turns.settled(deadline);
    }
  };

  /** Statements in one transaction; `release` (or the caller) rolls back whatever a failure left open. */
  const inTransaction = (connection: Connection, statements: ReadonlyArray<InStatement>, mode: TransactionMode) => {
    run(connection, BEGIN[mode]);
    const results = statements.map((statement) => {
      // A failed statement can end the transaction by itself (`ON CONFLICT ROLLBACK`): never go on outside one.
      if (!connection.inTransaction) throw clientError("TRANSACTION_CLOSED", "The transaction has been rolled back");
      return run(connection, statement);
    });
    run(connection, "COMMIT");
    return results;
  };

  const client: Client = {
    protocol: "file",
    get closed() {
      return pool.closed;
    },
    execute: (statement) => {
      const work = (connection: Connection) => run(connection, statement);
      return READS.test(typeof statement === "string" ? statement : statement.sql) ? using(work) : usingAgain(work);
    },
    batch: (statements, mode = "deferred") => usingAgain((connection) => inTransaction(connection, statements, mode)),
    migrate: (statements) =>
      using((connection) => {
        // The pragma is a no-op inside a transaction, so it is switched around it.
        run(connection, "PRAGMA foreign_keys = OFF");
        try {
          return inTransaction(connection, statements, "deferred");
        } finally {
          if (connection.inTransaction) run(connection, "ROLLBACK");
          run(connection, "PRAGMA foreign_keys = ON");
        }
      }),
    executeMultiple: (sql) => using((connection) => runScript(connection, sql)),
    transaction: async (mode = "write") => {
      const writes = mode === "write";
      if (writes) await turns.begin();
      let connection: Connection | undefined;
      const settle = () => {
        if (connection !== undefined) pool.release(connection);
        if (writes) turns.end();
      };
      try {
        connection = await pool.acquire(true);
        run(connection, BEGIN[mode]);
      } catch (error) {
        settle();
        throw error;
      }
      return openTransaction(pool, connection, settle);
    },
    close: () => pool.close(),
  };

  pool.openFirst();
  return client;
}

function openTransaction(pool: ConnectionPool, connection: Connection, onSettled: () => void): Transaction {
  let settled = false;
  const closed = () => settled || pool.closed || !connection.inTransaction;
  const active = (): Connection => {
    if (closed()) throw clientError("TRANSACTION_CLOSED", "The transaction is closed");
    return connection;
  };
  const settle = () => {
    if (settled) return;
    settled = true;
    onSettled();
  };
  return {
    get closed() {
      return closed();
    },
    execute: async (statement) => run(active(), statement),
    batch: async (statements) => statements.map((statement) => run(active(), statement)),
    executeMultiple: async (sql) => runScript(active(), sql),
    commit: async () => {
      try {
        run(active(), "COMMIT");
      } finally {
        settle();
      }
    },
    // `release` rolls back; a transaction that is over already only gives its connection back.
    rollback: async () => settle(),
    close: settle,
  };
}
