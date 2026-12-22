/**
 * bun run migrate:legacy: the one-shot import of toon-recipe's and toon-finance's databases into
 * this app (SPEC section 6, plan m5 decisions 5, 6, 15 and 16), as an Effect program since E5
 * (docs/EFFECT.md E10; plan `docs/plans/e5-scripts.md` P10, E5-T08).
 *
 * THE ORDER OF THIS FILE IS LOAD-BEARING. Everything in the legacy library reaches the shared
 * database client (and, through it, the env module, which freezes `DATABASE_URL` when it first
 * loads). A dry run must never open, create or switch to WAL the real target, so:
 *   - this file imports only node builtins, the `effect` and `@effect/platform-bun` packages, and
 *     TYPES statically (the two packages read no environment and open no database; plan e5
 *     deviation 3);
 *   - `main` resolves the environment itself (`resolveCliEnv`), copies the target into a scratch
 *     directory and points `process.env.DATABASE_URL` at that copy;
 *   - only then does it load the client, the migrator and the library, in the order
 *     `scripts/migrate.ts` and `import-order.test.ts` prove (no repo file is loaded before it);
 *   - the env module is never loaded here, not even after the redirect (nothing in this file needs
 *     it: the target and the upload directory are resolved by `resolveCliEnv`).
 * `legacy-cli.test.ts` guards the order textually and by subprocess (a dry run leaves no target
 * file and no `-wal` behind); `legacy-cli-usage.test.ts` spawns the usage and input errors.
 *
 * Exit codes travel as the program's success value (0, 1, 2); the runner's teardown sets
 * `process.exitCode` and never ends the process itself, so the report reaches a piped stdout in
 * full, as `process.exitCode = await main()` did. Every resource (the scratch directory, the
 * scratch client, the legacy snapshots, the real target) is released by the program's scope, in
 * the reverse order of acquisition.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { BunRuntime } from "@effect/platform-bun";
import { Console, Effect, Exit, Predicate, Runtime, Schema } from "effect";
import type { MappingError } from "./legacy/mapping.ts";
import type { LegacyInputError } from "./legacy/sources.ts";
import type { LegacyDb, MappingOverride, Report, TargetDb } from "./legacy/types.ts";

/** Monorepo root, computed here (the env module's own export may not be loaded; see above). */
const REPO_ROOT = resolve(import.meta.dir, "../../..");

export const USAGE = `Usage: bun run migrate:legacy -- [options]

Imports toon-recipe's and toon-finance's databases into the database named by DATABASE_URL.
Without --apply nothing is written: the whole migration runs against a scratch copy of the target
and prints the report (a dry run).

Options:
  --recipe-db <file>       toon-recipe's SQLite database (copy the whole data volume, WAL included)
  --recipe-uploads <dir>   toon-recipe's upload directory (needs --recipe-db)
  --finance-db <file>      toon-finance's SQLite database
  --mapping <json>         finance household -> recipe group overrides (needs --finance-db):
                           {"finance": {"<finance household id>": "<recipe group id>" | "new"}}
  --apply                  write the target (after a clean dry pass) and copy the uploads
  --report <file>          also write the report of the last pass as JSON
  --help                   print this text

At least one of --recipe-db and --finance-db is required. Relative paths resolve against the
repository root. The target is DATABASE_URL (a local file: URL, from the process environment or the
root .env); uploads go to UPLOAD_DIR (default ./data/uploads). Claim links of finance placeholders
use the first WEB_ORIGIN entry (default http://localhost:5173) and are printed by --apply only: the
apply output and its --report file are credentials, keep them out of any repository.

Exit codes: 0 success, 1 the run found errors, 2 usage, mapping or input error (nothing written).`;

/** A usage or environment problem found before anything is written (exit code 2). */
export class CliUsageError extends Schema.TaggedError<CliUsageError>()("CliUsageError", {
  message: Schema.String,
}) {
  readonly exitCode = 2;
}

/**
 * Merges the root `.env` and then `.env.local` into a COPY of `processEnv`: an existing value
 * wins, nothing is read when NODE_ENV is `test`.
 * Kept in step with the env module's `loadRootDotEnv`; that module cannot be loaded before the
 * redirect, so its line syntax (`export` prefix, quote stripping, trailing comments) is repeated.
 */
function mergeRootDotEnv(processEnv: NodeJS.ProcessEnv, repoRoot: string): Record<string, string | undefined> {
  const merged: Record<string, string | undefined> = { ...processEnv };
  if (merged.NODE_ENV === "test") return merged;
  for (const file of [".env", ".env.local"]) {
    const path = join(repoRoot, file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!match) continue;
      const key = match[1]!;
      if (merged[key] !== undefined) continue;
      let value = match[2]!.trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      } else {
        value = value.replace(/\s+#.*$/, "").trim();
      }
      merged[key] = value;
    }
  }
  return merged;
}

/** The env module's `WEB_ORIGIN` default (`env.ts`). */
const DEFAULT_WEB_ORIGIN = "http://localhost:5173";

/**
 * The target database URL and the upload directory, both absolute, and the web origin claim links
 * are built on (plan m3b decision 14: the first entry of `WEB_ORIGIN`, without a trailing slash,
 * default `http://localhost:5173` like the env module). `DATABASE_URL` is required and must be a
 * local `file:` URL (a remote target is refused: the dry run needs a file to copy); `UPLOAD_DIR`
 * defaults to `./data/uploads`. Reads the root `.env` and `.env.local` like the env module does,
 * never writes `process.env`. Throws {@link CliUsageError}.
 */
export function resolveCliEnv(
  processEnv: NodeJS.ProcessEnv,
  repoRoot: string,
): { databaseUrl: string; uploadDir: string; webOrigin: string } {
  const merged = mergeRootDotEnv(processEnv, repoRoot);
  const raw = merged.DATABASE_URL;
  if (raw === undefined || raw === "") {
    throw new CliUsageError({
      message:
        "DATABASE_URL is not set (process environment or the repo's root .env); point it at the target, e.g. DATABASE_URL=file:./migration-out/toon.db",
    });
  }
  if (!raw.startsWith("file:")) {
    throw new CliUsageError({
      message:
        "DATABASE_URL must be a local file: URL (e.g. file:./migration-out/toon.db); migrate:legacy does not write to a remote database",
    });
  }
  const path = raw.slice("file:".length);
  if (path.length === 0 || path.startsWith(":memory:")) {
    throw new CliUsageError({
      message: "DATABASE_URL names an in-memory database; point it at a file (e.g. file:./migration-out/toon.db)",
    });
  }
  const absolute = isAbsolute(path) ? path : resolve(repoRoot, path);
  const firstOrigin = (merged.WEB_ORIGIN || DEFAULT_WEB_ORIGIN)
    .split(",")
    .map((origin) => origin.trim())
    .find((origin) => origin.length > 0);
  return {
    databaseUrl: `file:${absolute}`,
    uploadDir: resolve(repoRoot, merged.UPLOAD_DIR || "./data/uploads"),
    webOrigin: (firstOrigin ?? DEFAULT_WEB_ORIGIN).replace(/\/+$/, ""),
  };
}

interface CliOptions {
  recipeDb?: string;
  recipeUploads?: string;
  financeDb?: string;
  mapping?: string;
  apply: boolean;
  report?: string;
  help: boolean;
}

/** Parses argv (decision 16); every problem is a {@link CliUsageError}. Paths resolve against `repoRoot`. */
export function parseCliArgs(argv: string[], repoRoot: string): CliOptions {
  let values: {
    "recipe-db"?: string;
    "recipe-uploads"?: string;
    "finance-db"?: string;
    mapping?: string;
    apply?: boolean;
    report?: string;
    help?: boolean;
  };
  try {
    ({ values } = parseArgs({
      args: argv,
      allowPositionals: false,
      strict: true,
      options: {
        "recipe-db": { type: "string" },
        "recipe-uploads": { type: "string" },
        "finance-db": { type: "string" },
        mapping: { type: "string" },
        apply: { type: "boolean" },
        report: { type: "string" },
        help: { type: "boolean" },
      },
    }));
  } catch (error) {
    throw new CliUsageError({ message: Predicate.isError(error) ? error.message : String(error) });
  }
  const path = (value: string | undefined): string | undefined =>
    value === undefined ? undefined : resolve(repoRoot, value);
  const options: CliOptions = { apply: values.apply === true, help: values.help === true };
  const recipeDb = path(values["recipe-db"]);
  const recipeUploads = path(values["recipe-uploads"]);
  const financeDb = path(values["finance-db"]);
  const mapping = path(values.mapping);
  const report = path(values.report);
  if (recipeDb) options.recipeDb = recipeDb;
  if (recipeUploads) options.recipeUploads = recipeUploads;
  if (financeDb) options.financeDb = financeDb;
  if (mapping) options.mapping = mapping;
  if (report) options.report = report;
  if (options.help) return options;
  if (!options.recipeDb && !options.financeDb) {
    throw new CliUsageError({ message: "give at least one of --recipe-db and --finance-db" });
  }
  if (options.recipeUploads && !options.recipeDb)
    throw new CliUsageError({ message: "--recipe-uploads needs --recipe-db" });
  if (options.mapping && !options.financeDb) throw new CliUsageError({ message: "--mapping needs --finance-db" });
  return options;
}

/** Copies a target database (`<db>` and `<db>-wal` when present, never `-shm`) to `dest`. */
function snapshotTarget(source: string, dest: string): void {
  if (!existsSync(source)) return;
  if (!statSync(source).isFile()) throw new CliUsageError({ message: `the target is not a file: ${source}` });
  copyFileSync(source, dest);
  if (existsSync(`${source}-wal`)) copyFileSync(`${source}-wal`, `${dest}-wal`);
}

/** The three refusals the CLI answers with exit 2 (plan e5 P5, P10). */
type ExitTwoError = CliUsageError | MappingError | LegacyInputError;

function isExitTwoError(u: unknown): u is ExitTwoError {
  return (
    Predicate.isTagged(u, "CliUsageError") ||
    Predicate.isTagged(u, "MappingError") ||
    Predicate.isTagged(u, "LegacyInputError")
  );
}

/**
 * Calls a pure function that throws one of the exit-2 errors synchronously (`parseCliArgs`, `resolveCliEnv`,
 * `snapshotTarget`, `parseMappingFile`). Inside Effect code a bare `throw` is a defect that `Effect.catchTags` never
 * sees (the run would exit 1 without its stderr lines), so the lift turns such a throw into a typed failure; any
 * other throw is rethrown and stays a defect, as it was a crash before (plan e5 P10).
 */
function liftExitTwo<A>(f: () => A): Effect.Effect<A, ExitTwoError> {
  return Effect.suspend(() => {
    try {
      return Effect.succeed(f());
    } catch (error) {
      if (isExitTwoError(error)) return Effect.fail(error);
      throw error;
    }
  });
}

/** The stderr lines of an exit-2 refusal, then the exit code (the usage hint for a usage error only). */
const refuse = Effect.fnUntraced(function* (message: string, usageHint: boolean) {
  yield* Console.error(`[migrate:legacy] error: ${message}`);
  if (usageHint) yield* Console.error("Run with --help for the usage.");
  yield* Console.error("[migrate:legacy] nothing was written.");
  return 2;
});

/** Closes a database client; a second close (or a failing one) is ignored, as the old `closers` loop did. */
function closeQuietly(close: () => void): Effect.Effect<void> {
  return Effect.ignoreCause(Effect.sync(close));
}

/**
 * The whole run (steps a to h); its success value is the exit code: 0, 1 (the run found errors) or 2 (usage, mapping
 * or input error, nothing written). Anything else fails the program (a crash, exit 1).
 */
export const main = Effect.fn("migrate-legacy.main")(
  function* (argv: string[] = process.argv.slice(2), env: NodeJS.ProcessEnv = process.env) {
    // a. arguments and usage
    const options = yield* liftExitTwo(() => parseCliArgs(argv, REPO_ROOT));
    if (options.help) {
      yield* Console.log(USAGE);
      return 0;
    }

    // b. the environment, resolved without the env module
    const { databaseUrl, uploadDir, webOrigin } = yield* liftExitTwo(() => resolveCliEnv(env, REPO_ROOT));
    const targetPath = databaseUrl.slice("file:".length);
    yield* Console.log(
      options.apply
        ? `[migrate:legacy] mode: apply (target ${targetPath})`
        : `[migrate:legacy] mode: dry-run (nothing is written to ${targetPath})`,
    );
    yield* Console.log(`[migrate:legacy] uploads: ${uploadDir}`);

    // c. the scratch copy of the target (acquired first, removed last); the shared client must open THAT file
    const scratch = yield* Effect.acquireRelease(
      Effect.sync(() => mkdtempSync(join(tmpdir(), "toon-migrate-legacy-"))),
      (dir) => Effect.sync(() => rmSync(dir, { recursive: true, force: true })),
    );
    const scratchTarget = join(scratch, "target.db");
    yield* liftExitTwo(() => snapshotTarget(targetPath, scratchTarget));
    yield* Effect.sync(() => {
      process.env.DATABASE_URL = `file:${scratchTarget}`;
      process.env.SESSION_SECRET ||= "migrate-legacy-does-not-use-the-session-secret";
    });

    // d. the library, loaded only now: the client first, then the migrator, then the legacy files
    const {
      client: scratchClient,
      db: scratchDb,
      dbReady,
      createDatabase,
    } = yield* Effect.promise(() => import("../src/db/client.ts"));
    const { migrateDatabase } = yield* Effect.promise(() => import("../src/db/migrate.ts"));
    yield* Effect.promise(() => import("./legacy/sources.ts")); // loaded for its place in the order only
    const { Database } = yield* Effect.promise(() => import("../src/db/database.ts"));
    const { parseMappingFile } = yield* Effect.promise(() => import("./legacy/mapping.ts"));
    const { exitCodeFor, renderReport, reportToJson } = yield* Effect.promise(() => import("./legacy/report.ts"));
    const { LegacyMigration } = yield* Effect.promise(() => import("./legacy/service.ts"));
    yield* Effect.addFinalizer(() => closeQuietly(() => scratchClient.close()));

    return yield* Effect.gen(function* () {
      const migration = yield* LegacyMigration;

      // e. inputs and the mapping, before any pass writes anything (each snapshot closes with the scope)
      const recipe: LegacyDb | undefined = options.recipeDb
        ? yield* migration.open("recipe", options.recipeDb, scratch)
        : undefined;
      const finance: LegacyDb | undefined = options.financeDb
        ? yield* migration.open("finance", options.financeDb, scratch)
        : undefined;
      let mapping: MappingOverride | undefined;
      if (options.mapping) {
        const mappingPath = options.mapping;
        const isFile = yield* Effect.sync(() => existsSync(mappingPath) && statSync(mappingPath).isFile());
        if (!isFile) {
          return yield* new CliUsageError({ message: `--mapping: file not found: ${mappingPath}` });
        }
        const known = yield* migration.knownLegacyIds(recipe, finance);
        mapping = yield* liftExitTwo(() => parseMappingFile(readFileSync(mappingPath, "utf8"), known));
      }
      const common = {
        ...(recipe ? { recipe } : {}),
        ...(finance ? { finance } : {}),
        ...(mapping ? { mapping } : {}),
      };

      // f. pass 1: the scratch copy, uploads planned and never copied
      yield* Effect.promise(() => dbReady);
      yield* migrateDatabase().pipe(Effect.provide(Database.layerFromExecutor(scratchDb)));
      const dryTarget: TargetDb = { db: scratchDb, client: scratchClient, url: databaseUrl };
      const dryReport: Report = yield* migration.run({
        ...common,
        mode: "dry-run",
        target: dryTarget,
        uploads: {
          ...(options.recipeUploads ? { sourceDir: options.recipeUploads } : {}),
          targetDir: uploadDir,
          copy: false,
        },
      });
      let last = dryReport;
      let code: number = exitCodeFor(dryReport);
      if (!options.apply || code !== 0) {
        yield* Effect.sync(() => process.stdout.write(renderReport(dryReport)));
      } else {
        // g. --apply: the dry pass was clean, so write the real target. Only this pass gets the web
        //    origin: claim links (credentials) appear in its report and nowhere else (plan m3b
        //    decision 14); a later --apply re-prints a still-pending link and writes nothing.
        yield* Console.log(`[migrate:legacy] dry pass clean; writing ${targetPath}`);
        const real = yield* Effect.acquireRelease(
          Effect.sync(() => createDatabase({ url: databaseUrl })),
          (created) => closeQuietly(() => created.client.close()),
        );
        yield* Effect.promise(() => real.ready);
        yield* migrateDatabase().pipe(Effect.provide(Database.layerFromExecutor(real.db)));
        const applied: Report = yield* migration.run({
          ...common,
          mode: "apply",
          webOrigin,
          target: { db: real.db, client: real.client, url: databaseUrl },
          uploads: {
            ...(options.recipeUploads ? { sourceDir: options.recipeUploads } : {}),
            targetDir: uploadDir,
            copy: true,
          },
        });
        // the rows sit in the WAL until a checkpoint: leave one self-contained file behind (the
        // operator copies the target to the server)
        yield* Effect.promise(() => real.client.execute("PRAGMA wal_checkpoint(TRUNCATE)"));
        yield* Effect.sync(() => process.stdout.write(renderReport(applied)));
        last = applied;
        code = exitCodeFor(applied);
      }

      // h. the JSON report of the last pass
      if (options.report) {
        const reportPath = options.report;
        yield* Effect.sync(() => {
          mkdirSync(dirname(reportPath), { recursive: true });
          writeFileSync(reportPath, reportToJson(last));
        });
      }
      return code;
    }).pipe(Effect.provide(LegacyMigration.layer));
  },
  (program) =>
    Effect.catchTags(program, {
      CliUsageError: (error) => refuse(error.message, true),
      MappingError: (error) => refuse(error.message, false),
      LegacyInputError: (error) => refuse(error.message, false),
    }),
  Effect.scoped,
);

/**
 * The runner's teardown (plan e5 P10): the exit code is the program's numeric success value, else
 * `Runtime.defaultTeardown`'s (130 for an interruption, the error's marker or 1 for a failure). It only sets
 * `process.exitCode` and never ends the process itself: the event loop drains, so a piped stdout gets the whole
 * report.
 */
const teardown: Runtime.Teardown = (exit) =>
  Runtime.defaultTeardown(exit, (code) => {
    process.exitCode = Exit.isSuccess(exit) && Predicate.isNumber(exit.value) ? exit.value : code;
  });

if (import.meta.main) BunRuntime.runMain(main(), { teardown });
