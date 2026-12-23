/**
 * The `bun:sqlite` client (`apps/api/src/db/sqlite.ts`, ADR 0019): the rules the app relied on in `@libsql/client` and
 * `bun:sqlite` does not have by itself — asynchronous transactions, a pool, foreign keys on every connection, error codes.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { drizzle } from "../src/db/drizzle.ts";
import { type Client, type ClientConfig, createClient } from "../src/db/sqlite.ts";

const dir = mkdtempSync(join(tmpdir(), "toon-sqlite-client-"));
const clients: Client[] = [];
let count = 0;

async function open(config: Partial<ClientConfig> = {}): Promise<Client> {
  const client = createClient({ url: `file:${join(dir, `${++count}.db`)}`, ...config });
  clients.push(client);
  await client.executeMultiple(
    "PRAGMA journal_mode = WAL; CREATE TABLE p (id TEXT PRIMARY KEY, n INTEGER); CREATE TABLE c (id TEXT, p TEXT NOT NULL REFERENCES p(id) ON DELETE CASCADE);",
  );
  return client;
}

const ids = async (client: Client) => (await client.execute("SELECT id FROM p ORDER BY id")).rows.map((row) => row.id);

/** The rejection itself: its `code` is what the app branches on. */
const failure = (work: Promise<unknown>) =>
  work.then(
    () => undefined,
    (error: { code: string; extendedCode?: string; message: string }) => error,
  );

afterAll(() => {
  for (const client of clients) client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("transactions", () => {
  test("a statement of another caller neither joins nor sees an open transaction", async () => {
    const client = await open();
    const tx = await client.transaction("write");
    await tx.execute("INSERT INTO p VALUES ('a', 1)");
    expect(await ids(client)).toEqual([]);
    await tx.commit();
    expect(await ids(client)).toEqual(["a"]);
    expect(tx.closed).toBe(true);
    expect((await failure(tx.execute("SELECT 1")))?.code).toBe("TRANSACTION_CLOSED");
  });

  test("drizzle's asynchronous transaction callback is atomic across awaits", async () => {
    const client = await open();
    const db = drizzle(client);
    const error = await failure(
      db.transaction(async (tx) => {
        await tx.run(sql`INSERT INTO p VALUES ('a', 1)`);
        await Bun.sleep(5);
        await tx.run(sql`INSERT INTO p VALUES ('b', 1)`);
        throw new Error("stop");
      }),
    );
    expect(error?.message).toBe("stop");
    expect(await ids(client)).toEqual([]);
  });

  test("a failed batch leaves nothing behind and the connection usable", async () => {
    const client = await open({ concurrency: 1 });
    const error = await failure(
      client.batch(["INSERT INTO p VALUES ('a', 1)", "INSERT INTO p VALUES ('a', 2)"], "write"),
    );
    expect(error?.code).toBe("SQLITE_CONSTRAINT");
    expect(await ids(client)).toEqual([]);
  });

  test("with every connection held by transactions a statement fails instead of waiting for itself", async () => {
    const client = await open({ concurrency: 1 });
    const tx = await client.transaction("write");
    expect((await failure(client.execute("SELECT 1")))?.code).toBe("TRANSACTION_ACTIVE");
    await tx.rollback();
    expect((await client.execute("SELECT 1 AS one")).rows[0]?.one).toBe(1);
  });

  test("two transactions of one client take turns instead of blocking the thread", async () => {
    const client = await open({ timeout: 2000 });
    await client.execute("INSERT INTO p VALUES ('n', 0)");
    const order: number[] = [];
    const started = performance.now();
    await Promise.all(
      Array.from({ length: 30 }, async (_, index) => {
        const tx = await client.transaction("write");
        order.push(index);
        const n = Number((await tx.execute("SELECT n FROM p WHERE id = 'n'")).rows[0]?.n);
        await Bun.sleep(1);
        await tx.execute({ sql: "UPDATE p SET n = ? WHERE id = 'n'", args: [n + 1] });
        await tx.commit();
      }),
    );
    expect((await client.execute("SELECT n FROM p")).rows[0]?.n).toBe(30);
    expect(order).toEqual(Array.from({ length: 30 }, (_, index) => index));
    expect(performance.now() - started).toBeLessThan(1500);
  });

  test("a write beside an open transaction waits for it; a read does not", async () => {
    const client = await open({ timeout: 2000 });
    const tx = await client.transaction("write");
    await tx.execute("INSERT INTO p VALUES ('a', 1)");
    const done: string[] = [];
    const writes = [
      client.execute("INSERT INTO p VALUES ('b', 1)").then(() => done.push("b")),
      client
        .batch(["INSERT INTO p VALUES ('c', 1)", "INSERT INTO p VALUES ('d', 1)"], "write")
        .then(() => done.push("c")),
    ];
    await Bun.sleep(5);
    expect(done).toEqual([]);
    expect(await ids(client)).toEqual([]);
    await tx.commit();
    await Promise.all(writes);
    expect((await ids(client)).sort()).toEqual(["a", "b", "c", "d"]);
    expect((await client.execute("PRAGMA busy_timeout")).rows[0]?.[0]).toBe(2000);
  });

  test("the wait ends after the busy timeout, and the next caller still gets its turn", async () => {
    const client = await open({ timeout: 30 });
    const tx = await client.transaction("write");
    expect((await failure(client.transaction("write")))?.code).toBe("SQLITE_BUSY");
    expect((await failure(client.execute("INSERT INTO p VALUES ('a', 1)")))?.code).toBe("SQLITE_BUSY");
    await tx.rollback();
    const next = await client.transaction("write");
    await next.execute("INSERT INTO p VALUES ('a', 1)");
    await next.commit();
    expect(await ids(client)).toEqual(["a"]);
  });
});

describe("connections", () => {
  test("every pooled connection enforces foreign keys and has the busy timeout", async () => {
    const client = await open({ timeout: 1234 });
    const first = await client.transaction("read");
    const second = await client.transaction("read");
    for (const connection of [first, second, client]) {
      expect((await connection.execute("PRAGMA foreign_keys")).rows[0]?.[0]).toBe(1);
      expect((await connection.execute("PRAGMA busy_timeout")).rows[0]?.[0]).toBe(1234);
    }
    first.close();
    second.close();
    await client.batch(["INSERT INTO p VALUES ('a', 1)", "INSERT INTO c VALUES ('x', 'a')"], "write");
    await client.execute("DELETE FROM p");
    expect((await client.execute("SELECT count(*) FROM c")).rows[0]?.[0]).toBe(0);
  });

  test("migrate() switches foreign keys off for the DDL and on again, also after a failure", async () => {
    const client = await open({ concurrency: 1 });
    await client.migrate(["INSERT INTO c VALUES ('orphan', 'nobody')"]);
    await failure(client.migrate(["nonsense"]));
    expect((await client.execute("PRAGMA foreign_keys")).rows[0]?.[0]).toBe(1);
  });

  test("a closed client and a remote URL are refused by code", async () => {
    const client = await open();
    client.close();
    expect((await failure(client.execute("SELECT 1")))?.code).toBe("CLIENT_CLOSED");
    expect(() => createClient({ url: "libsql://example.invalid" })).toThrow("URL_SCHEME_NOT_SUPPORTED");
  });
});

describe("values and errors", () => {
  test("a unique violation has the message and the codes the services read", async () => {
    const client = await open();
    await client.execute("INSERT INTO p VALUES ('a', 1)");
    const error = await failure(client.execute("INSERT INTO p VALUES ('a', 1)"));
    expect(error?.message).toBe("SQLITE_CONSTRAINT: UNIQUE constraint failed: p.id");
    expect(error?.extendedCode).toBe("SQLITE_CONSTRAINT_PRIMARYKEY");
  });

  test("integers stay exact, unsafe ones are refused, blobs and named arguments round-trip", async () => {
    const client = await open();
    const max = Number.MAX_SAFE_INTEGER;
    expect((await client.execute({ sql: "SELECT ? AS n, typeof(?1) AS t", args: [max] })).rows[0]).toMatchObject({
      n: max,
      t: "integer",
    });
    expect(await failure(client.execute("SELECT 9007199254740993"))).toBeDefined();
    const blob = (await client.execute({ sql: "SELECT :b AS b", args: { b: new Uint8Array([1, 2]) } })).rows[0]?.b;
    expect(new Uint8Array(blob as ArrayBuffer)).toEqual(new Uint8Array([1, 2]));
  });
});
