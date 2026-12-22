/**
 * The `AppConfig` service: the schema-validated environment (docs/EFFECT.md E7, E10; plan
 * `docs/plans/e2-api-core-services.md` P5). Every variable is documented in /.env.example.
 *
 * - `AppConfig.config` is a `Config.Config<Env>`: it reads every known variable from the
 *   CURRENT `ConfigProvider` and decodes the map through the one schema below with every issue
 *   collected; a failure is a `Config.ConfigError` whose `configErrorLines` equal `parseEnv`'s.
 * - `AppConfig.layer` provides the PROCESS value (`resolveProcessEnv()`): resolved once per
 *   process, with the root `.env` / `.env.local` loaded (process env wins, nothing loaded under
 *   `NODE_ENV=test`), empty and whitespace-only values unset, the ADR 0009 test rules, and a bad
 *   environment printed and `process.exit(1)` as before. `apps/api/src/env.ts` re-exports that
 *   very object as `env`.
 * - `AppConfig.layerFrom(values)` decodes explicit raw values: no `process.env`, no dotenv, no
 *   test rules, `""` kept as a value (as `parseEnv` does). For scripts that must not touch the
 *   process environment (`migrate-legacy.ts`, E5) and for tests.
 *
 * This file is the root of the API's import graph: it imports nothing from the API, and
 * importing it has no side effect (no dotenv load, no temp DB, no exit) until the process value
 * is first resolved.
 */
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { ALL_ISSUES, LOCALES } from "@toon/shared";
import {
  Cause,
  Config,
  ConfigProvider,
  Context,
  Effect,
  Exit,
  Layer,
  Option,
  Predicate,
  Record as EffectRecord,
  Schema,
  SchemaGetter,
  SchemaIssue,
  SchemaTransformation,
  Struct,
} from "effect";

/**
 * What relative paths and `.env` resolve against: the monorepo root (apps/api/src/config.ts -> ../../..), or the working
 * directory of the compiled executable (ADR 0019).
 */
export const REPO_ROOT = Bun.isStandaloneExecutable ? process.cwd() : resolve(import.meta.dir, "../../..");

/**
 * The web app inside the compiled executable, which serves it unless `WEB_DIST_DIR` names another; `null` in the repo.
 * Relative to this file on purpose: the executable keeps the layout below `apps/`, not the path from the repo root.
 */
const EMBEDDED_WEB_DIST = Bun.isStandaloneExecutable ? resolve(import.meta.dir, "../../web/dist") : null;

/**
 * Bun only auto-loads .env from the current working directory, but the API is
 * started from apps/api. So we load the ROOT .env (and .env.local) ourselves —
 * existing process env always wins.
 */
function loadRootDotEnv(): void {
  // Never let a developer .env leak into `bun test` — tests use a fresh temp file
  // DB (see rawEnv) unless the test itself sets TEST_DATABASE_URL in process.env.
  if (process.env.NODE_ENV === "test") return;
  for (const file of [".env", ".env.local"]) {
    const path = join(REPO_ROOT, file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
      if (!match) continue;
      const key = match[1]!;
      if (process.env[key] !== undefined) continue;
      let value = match[2]!.trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      } else {
        value = value.replace(/\s+#.*$/, "").trim();
      }
      process.env[key] = value;
    }
  }
}

/** Resolves a relative `file:` DB path against the repo root, not the cwd. */
function resolveDatabaseUrl(url: string): string {
  if (!url.startsWith("file:")) return url;
  const path = url.slice("file:".length);
  if (path.length === 0 || path.startsWith(":memory:") || isAbsolute(path)) return url;
  return `file:${resolve(REPO_ROOT, path)}`;
}

/** `"1"` / `"true"` (any case) is true, every other string false; an unset variable stays `undefined`. */
const BooleanishSchema = Schema.optional(
  Schema.String.pipe(
    Schema.decodeTo(
      Schema.Boolean,
      SchemaTransformation.transform({
        decode: (value) => value === "1" || value.toLowerCase() === "true",
        encode: (value) => (value ? "1" : "0"),
      }),
    ),
  ),
);

/**
 * z.coerce.number().int().min().max(): `Number(input)` first, then ONE filter, so a bad value
 * is one line (NaN, a fraction and an out-of-range number all fail the same check).
 */
function coercedInt(minimum: number, maximum: number) {
  return Schema.String.pipe(
    Schema.decodeTo(
      Schema.Number.check(
        Schema.makeFilter((value) => Number.isInteger(value) && value >= minimum && value <= maximum, {
          expected: `an integer between ${minimum} and ${maximum}`,
        }),
      ),
      SchemaTransformation.transform({ decode: Number, encode: String }),
    ),
  );
}

const EnvFields = Schema.Struct({
    NODE_ENV: Schema.Literals(["development", "production", "test"]).pipe(
      Schema.withDecodingDefaultType(Effect.succeed("development" as const)),
    ),

    /** A local SQLite file, "file:./data/local.db"; a remote database is refused below (ADR 0019). */
    DATABASE_URL: Schema.String.check(
      Schema.isMinLength(1, { message: "DATABASE_URL fehlt (z. B. file:./data/local.db)" }),
    ),

    API_PORT: coercedInt(1, 65535).pipe(Schema.withDecodingDefaultType(Effect.succeed(3001))),
    /**
     * The interface locale a request/mail falls back to when nothing more
     * specific is known: an unrecognised/absent `Accept-Language`, or a
     * recipient whose `users.locale` is null. NOT the CONTENT language of a
     * recipe (`recipes.language`) — see CLAUDE.md's interface/content gotcha.
     */
    DEFAULT_LOCALE: Schema.Literals(LOCALES).pipe(Schema.withDecodingDefaultType(Effect.succeed("de" as const))),
    /** Comma-separated list of allowed browser origins (CORS, credentials: true). */
    WEB_ORIGIN: Schema.String.check(Schema.isMinLength(1)).pipe(
      Schema.withDecodingDefaultType(Effect.succeed("http://localhost:5173")),
    ),
    SESSION_SECRET: Schema.String.check(
      Schema.isMinLength(16, { message: "SESSION_SECRET muss mindestens 16 Zeichen haben" }),
    ),

    PUBLIC_API_URL: Schema.optional(Schema.String),

    GOOGLE_CLIENT_ID: Schema.optional(Schema.String),
    GOOGLE_CLIENT_SECRET: Schema.optional(Schema.String),
    GITHUB_CLIENT_ID: Schema.optional(Schema.String),
    GITHUB_CLIENT_SECRET: Schema.optional(Schema.String),
    /** Public base URL of the API; OAuth redirect URIs are built from it. */
    OAUTH_REDIRECT_BASE: Schema.String.pipe(
      Schema.withDecodingDefaultType(Effect.succeed("http://localhost:3001")),
    ),

    UPLOAD_DIR: Schema.String.pipe(Schema.withDecodingDefaultType(Effect.succeed("./data/uploads"))),

    /**
     * FEATURE FLAG for PHOTO import. **Off unless set**, which is the whole
     * point: URL import is pure fetch-and-parse, while OCR needs the `tesseract`
     * binary (~105 MB with the language packs Debian pulls in) plus an image decode
     * resident whenever a job runs. A small VPS runs the app comfortably without
     * it; turning this on is an explicit decision to pay for it. See
     * services/import/capabilities.ts for what it gates.
     *
     * Enabling it on an image built WITHOUT the binary is not a crash: the
     * pipeline answers the documented 422 (`ocr_failed` /
     * `reason: "tesseract_unavailable"`). The Docker image derives its default
     * from the `WITH_OCR` build arg, so a slim image ships with this off.
     */
    IMPORT_OCR_ENABLED: BooleanishSchema,

    /**
     * FEATURE FLAG for PDF import, separate from photos because it costs an order
     * of magnitude more: a scan is up to MAX_PDF_PAGES tesseract runs plus poppler,
     * and even a digital PDF hands `unpdf` the whole parsed document. On one core
     * a ten-page scan cannot finish inside OCR_TIMEOUT_MS, so a small box wants
     * photos WITHOUT PDFs.
     *
     * UNSET FOLLOWS `IMPORT_OCR_ENABLED`, so an existing deployment that turned OCR
     * on keeps PDF import exactly as before and only an explicit `0` takes it away.
     */
    IMPORT_PDF_ENABLED: BooleanishSchema,

    /**
     * How many OCR pipelines may run at once, process-wide. This is directly the
     * peak number of concurrent `tesseract` processes, i.e. the app's memory
     * ceiling — see MAX_CONCURRENT_OCR's seat in services/ocr/index.ts.
     *
     * DEFAULT 1, because one job already saturates a one-core VPS and two peaked
     * past what a 1 GB box has. Raise it only with a `docker stats` measurement of
     * two parallel photo imports. A request that finds every slot taken now WAITS
     * (bounded) instead of failing immediately.
     */
    IMPORT_OCR_CONCURRENCY: coercedInt(1, 8).pipe(Schema.withDecodingDefaultType(Effect.succeed(1))),

    TESSERACT_LANGS: Schema.String.pipe(Schema.withDecodingDefaultType(Effect.succeed("deu+eng"))),
    /**
     * OCR and PDF rasterization run as NATIVE SUBPROCESSES, so both binaries have
     * to be on the host. The Docker image installs them (`tesseract-ocr`,
     * `tesseract-ocr-deu`, `tesseract-ocr-eng`, `poppler-utils`); these overrides
     * exist for a dev machine that keeps them somewhere else, or a Nix/Homebrew
     * path. Each language in TESSERACT_LANGS needs its own `tesseract-ocr-<lang>`
     * package — a missing one fails at recognise time with a 422 naming it.
     */
    TESSERACT_BIN: Schema.String.pipe(Schema.withDecodingDefaultType(Effect.succeed("tesseract"))),
    PDFTOPPM_BIN: Schema.String.pipe(Schema.withDecodingDefaultType(Effect.succeed("pdftoppm"))),

    /**
     * Directory of the built web app (`apps/web/dist`). When set, the API also
     * serves the PWA from its own port — which is how the Docker image runs, and
     * the reason a container needs no CORS, no second origin and no API URL baked
     * into the bundle at build time. Unset in dev, where the dev server serves it.
     */
    WEB_DIST_DIR: Schema.optional(Schema.String),

    /**
     * Outgoing mail. ALL OPTIONAL: with nothing configured the API uses the
     * ConsoleMailer, which logs the message (including the link) and sends
     * nothing — so `bun run dev` and `bun test` never touch the network and an
     * install without mail still boots.
     *
     * "console" (default) | "smtp" | "resend"
     *
     * "smtp" is the self-hosted transport and needs no API key at all — any mail
     * provider's submission access will do; see MAIL_HOST below. The Docker stack
     * leaves this UNSET, so a deployment that never configures mail logs its links
     * rather than pretending to send them.
     */
    MAIL_TRANSPORT: Schema.optional(Schema.Literals(["console", "smtp", "resend"])),
    /** Sender, "Name <address>" or a bare address. Required for a real transport. */
    MAIL_FROM: Schema.optional(Schema.String),
    /** Resend API key (re_…). Required when MAIL_TRANSPORT=resend. */
    MAIL_API_KEY: Schema.optional(Schema.String),

    /** SMTP relay host, e.g. "smtp.resend.com". Required when MAIL_TRANSPORT=smtp. */
    MAIL_HOST: Schema.optional(Schema.String),
    /** Defaults to 465 for MAIL_SECURITY=tls, otherwise 587. */
    MAIL_PORT: Schema.optional(coercedInt(1, 65535)),
    /** Omit both for a relay that does not authenticate. */
    MAIL_USER: Schema.optional(Schema.String),
    MAIL_PASSWORD: Schema.optional(Schema.String),
    /**
     * "starttls" (default) — plaintext greeting then a MANDATORY upgrade, port 587,
     * "tls"                — TLS from the first byte, port 465,
     * "none"               — plaintext, only defensible for a relay on the same
     *                        private network, and env.ts refuses to combine it
     *                        with credentials.
     */
    MAIL_SECURITY: Schema.optional(Schema.Literals(["starttls", "tls", "none"])),
    /** Accept a self-signed relay certificate. Off unless you know why you need it. */
    MAIL_TLS_INSECURE: BooleanishSchema,

    /** Optional: set to 1 to log every SQL statement. */
    DEBUG_SQL: BooleanishSchema,

    /**
     * DANGEROUS, development only: lets the URL importer fetch localhost /
     * private-network addresses. Needed to import from a fixture served on
     * 127.0.0.1 (see the smoke test in README.md). IGNORED in production.
     */
    IMPORT_ALLOW_PRIVATE_HOSTS: BooleanishSchema,

    /**
     * Set to 1 ONLY when the API really sits behind a reverse proxy that
     * overwrites X-Forwarded-For (nginx/Caddy/Traefik/Cloudflare). Without it the
     * rate limiter uses the socket address, because otherwise anyone could reset
     * their own login/register bucket by sending a fresh X-Forwarded-For header.
     */
    TRUST_PROXY: BooleanishSchema,
});

/** The derived fields, computed once after the variables decoded. */
function deriveEnv(value: typeof EnvFields.Type) {
  const isRemoteDb = /^(libsql|https|http|wss|ws):/i.test(value.DATABASE_URL);
  return {
    ...value,
    isProduction: value.NODE_ENV === "production",
    isTest: value.NODE_ENV === "test",
    /** Origins allowed by CORS, already split and trimmed. */
    webOrigins: value.WEB_ORIGIN.split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
    /** "file" for a local SQLite file / memory DB; "remote" never passes {@link EnvSchema}. */
    databaseKind: (isRemoteDb ? "remote" : "file") as "remote" | "file",
    /** DATABASE_URL with relative file: paths resolved against the repo root. */
    databaseUrl: resolveDatabaseUrl(value.DATABASE_URL),
    /** Absolute upload directory (relative paths resolve from the repo root). */
    uploadDir: resolve(REPO_ROOT, value.UPLOAD_DIR),
    googleOAuthConfigured:
      Predicate.isString(value.GOOGLE_CLIENT_ID) &&
      value.GOOGLE_CLIENT_ID.length > 0 &&
      Predicate.isString(value.GOOGLE_CLIENT_SECRET) &&
      value.GOOGLE_CLIENT_SECRET.length > 0,
    githubOAuthConfigured:
      Predicate.isString(value.GITHUB_CLIENT_ID) &&
      value.GITHUB_CLIENT_ID.length > 0 &&
      Predicate.isString(value.GITHUB_CLIENT_SECRET) &&
      value.GITHUB_CLIENT_SECRET.length > 0,
    /** Whether X-Forwarded-For / X-Real-IP may be believed (see TRUST_PROXY). */
    trustProxy: value.TRUST_PROXY === true,
    /** SSRF guard escape hatch — can never be enabled in production. */
    allowPrivateImportHosts:
      value.IMPORT_ALLOW_PRIVATE_HOSTS === true && value.NODE_ENV !== "production",
    /**
     * Whether PHOTO import is offered at all (see IMPORT_OCR_ENABLED).
     * Read through `isOcrImportEnabled()` in services/import/capabilities.ts,
     * never directly, so tests can flip it.
     */
    ocrImportEnabled: value.IMPORT_OCR_ENABLED === true,
    /**
     * Whether PDF import is offered (see IMPORT_PDF_ENABLED). Unset FOLLOWS the
     * photo flag, so `IMPORT_OCR_ENABLED=1` alone keeps the pre-split behaviour
     * and only an explicit `IMPORT_PDF_ENABLED=0` splits them apart.
     */
    pdfImportEnabled: (value.IMPORT_PDF_ENABLED ?? value.IMPORT_OCR_ENABLED) === true,
    /** Peak concurrent OCR pipelines; see IMPORT_OCR_CONCURRENCY. */
    ocrConcurrency: value.IMPORT_OCR_CONCURRENCY,
    /** Which mail adapter services/mail/index.ts builds. Always "console" in tests. */
    mailTransport: (value.NODE_ENV === "test" ? "console" : value.MAIL_TRANSPORT ?? "console") as
      | "console"
      | "smtp"
      | "resend",
    /** Sender address; the ConsoleMailer is happy with the placeholder. */
    mailFrom: value.MAIL_FROM ?? "Rezepte <noreply@localhost>",
    /** How the SMTP session is encrypted; see MAIL_SECURITY. */
    mailSecurity: (value.MAIL_SECURITY ?? "starttls") as "starttls" | "tls" | "none",
    /** Submission port, defaulted from the chosen security rather than guessed. */
    mailPort: value.MAIL_PORT ?? (value.MAIL_SECURITY === "tls" ? 465 : 587),
    /** Absolute path of the built web app, or null when the API serves no UI. */
    webDistDir:
      value.WEB_DIST_DIR === undefined ? EMBEDDED_WEB_DIST : resolve(REPO_ROOT, value.WEB_DIST_DIR),
    /** The locale `requestLocale(c)` and mail fall back to. See DEFAULT_LOCALE above. */
    defaultLocale: value.DEFAULT_LOCALE,
  };
}

/**
 * The decoded variables plus the derived fields as a schema: the type side of `EnvFields`
 * (defaults applied, booleans decoded) with the derived fields added, so the cross-field
 * refinements below read the finished object.
 */
const EnvValue = EnvFields.mapFields(Struct.map(Schema.toType)).pipe(
  Schema.fieldsAssign({
    isProduction: Schema.Boolean,
    isTest: Schema.Boolean,
    webOrigins: Schema.Array(Schema.String),
    databaseKind: Schema.Literals(["remote", "file"]),
    databaseUrl: Schema.String,
    uploadDir: Schema.String,
    googleOAuthConfigured: Schema.Boolean,
    githubOAuthConfigured: Schema.Boolean,
    trustProxy: Schema.Boolean,
    allowPrivateImportHosts: Schema.Boolean,
    ocrImportEnabled: Schema.Boolean,
    pdfImportEnabled: Schema.Boolean,
    ocrConcurrency: Schema.Number,
    mailTransport: Schema.Literals(["console", "smtp", "resend"]),
    mailFrom: Schema.String,
    mailSecurity: Schema.Literals(["starttls", "tls", "none"]),
    mailPort: Schema.Number,
    webDistDir: Schema.NullOr(Schema.String),
    defaultLocale: Schema.Literals(LOCALES),
  }),
);

/** One cross-field rule: `undefined` passes, the message is the whole failure text. */
function refinement(holds: (value: typeof EnvValue.Type) => boolean, message: string) {
  return Schema.makeFilter<typeof EnvValue.Type>((value) => (holds(value) ? undefined : message));
}

const EnvSchema = EnvFields.pipe(
  Schema.decodeTo(
    EnvValue.check(
      // The `.env.example` placeholder passes the length check (toon-finance 1715207,
      // gotcha 74). A public secret makes every value derived from it predictable (the
      // signatures of the /uploads URLs, the session handles) — and a copied template is exactly
      // how it would end up on a real host.
      refinement(
        (value) => value.NODE_ENV !== "production" || !/^change-me/i.test(value.SESSION_SECRET),
        "SESSION_SECRET is still the .env.example placeholder — generate one: openssl rand -hex 32",
      ),
      refinement(
        (value) => value.databaseKind === "file",
        "DATABASE_URL must be a local file: URL; remote libsql:// databases are no longer supported (ADR 0019)",
      ),
      // Fail at boot rather than at the first invite: a deployment that asked for a
      // real transport but forgot the key would otherwise look fine and silently
      // never deliver anything.
      refinement(
        (value) => value.mailTransport !== "resend" || (value.MAIL_API_KEY ?? "").length > 0,
        "MAIL_API_KEY is required for MAIL_TRANSPORT=resend",
      ),
      refinement(
        (value) => value.mailTransport === "console" || (value.MAIL_FROM ?? "").length > 0,
        "MAIL_FROM is required for a real MAIL_TRANSPORT (a verified sender domain)",
      ),
      refinement(
        (value) => value.mailTransport !== "smtp" || (value.MAIL_HOST ?? "").length > 0,
        "MAIL_HOST is required for MAIL_TRANSPORT=smtp (your mail provider's submission host)",
      ),
      // Credentials over an unencrypted session would be readable by anything on the
      // path. The only setup that legitimately uses MAIL_SECURITY=none is a relay on
      // the same private network, and that one needs no login — so this combination is
      // always a mistake, and it is one that looks like it works.
      refinement(
        (value) =>
          value.mailTransport !== "smtp" ||
          (value.MAIL_SECURITY ?? "starttls") !== "none" ||
          (value.MAIL_USER ?? "").length === 0,
        "MAIL_USER/MAIL_PASSWORD must not be combined with MAIL_SECURITY=none — the credentials would cross the network in cleartext (use MAIL_SECURITY=starttls or =tls)",
      ),
    ),
    {
      decode: SchemaGetter.transform(deriveEnv),
      // The environment is only ever read; there is nothing to write back.
      encode: SchemaGetter.forbidden(() => "the environment is read-only"),
    },
  ),
);

export type Env = typeof EnvSchema.Type;

/** `toon-household-test-<pid>-<uuid>.db`: the pid lets a later run tell a dead run's file. */
const TEST_DB_PREFIX = "toon-household-test-";
const TEST_DB_NAME = /^toon-household-test-(\d+)-[0-9a-f-]{36}\.db(?:-wal|-shm|-journal)?$/;

/**
 * Test-friendly defaults so `bun test` works without any setup — and so a
 * developer .env (which Bun auto-loads from the cwd) can never point tests at
 * the real database.
 *
 * The default is a fresh TEMP FILE per process, not `file::memory:` (ADR 0009,
 * toon-finance gotcha 2 and its `defaultTestDatabaseUrl()`): the ledger's tests
 * must see real transactions, and `withTransaction` (core and finance
 * `support.ts`) degrades to sequential statements on a memory URL. `bun test`
 * runs every file in ONE process and this module is a singleton, so the URL
 * resolved here the first time any test file imports `env.ts` is the one the
 * whole run shares — exactly as the single `file::memory:` client was shared
 * before. The file and its `-wal` / `-shm` siblings are removed when the
 * process exits, or by the next run once the process is gone (see below).
 *
 * `TEST_DATABASE_URL` still overrides this (a fixed file, or an explicit
 * `file::memory:`, which brings back the degraded, non-transactional mode).
 */
function defaultTestDatabaseUrl(): string {
  const dir = tmpdir();
  sweepStaleTestDatabases(dir);
  const path = join(dir, `${TEST_DB_PREFIX}${process.pid}-${crypto.randomUUID()}.db`);
  // Synchronous on purpose: "exit" handlers cannot await. Errors are ignored — a
  // leftover file in the OS temp dir is harmless, a crash on the way out is not.
  // `bun test` (1.4) does not emit "exit" (nor "beforeExit") for its own process,
  // so under the test runner the sweep above is what removes the file: the NEXT
  // run deletes every test DB whose process is gone. The handler still covers a
  // plain `bun` process started with NODE_ENV=test.
  process.on("exit", () => removeTestDatabase(path));
  return `file:${path}`;
}

/** Removes the test DB file and its WAL siblings; never throws. */
function removeTestDatabase(path: string): void {
  for (const file of [path, `${path}-wal`, `${path}-shm`, `${path}-journal`]) {
    try {
      rmSync(file, { force: true });
    } catch {
      // ignored, see defaultTestDatabaseUrl
    }
  }
}

/**
 * Deletes the temp test DBs of `bun test` processes that no longer run (the pid is
 * part of the file name). A live pid — a parallel run, or a reused pid — keeps its
 * files; they go on a later run. Never throws.
 */
function sweepStaleTestDatabases(dir: string): void {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names) {
    const match = TEST_DB_NAME.exec(name);
    if (!match) continue;
    const pid = Number(match[1]);
    if (pid === process.pid || processIsAlive(pid)) continue;
    try {
      rmSync(join(dir, name), { force: true });
    } catch {
      // ignored: someone else's file, or already gone
    }
  }
}

function processIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: the process exists but belongs to another user.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function rawEnv(): Record<string, string | undefined> {
  const source: Record<string, string | undefined> = {};
  // Empty strings in .env ("MAIL_API_KEY=") mean "not set", so that
  // .default()/.optional() kick in instead of failing a min(1) check.
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string" && value.trim().length === 0) continue;
    source[key] = value;
  }
  if (source.NODE_ENV === "test") {
    source.DATABASE_URL = source.TEST_DATABASE_URL ?? defaultTestDatabaseUrl();
    source.SESSION_SECRET ??= "test-secret-test-secret-test-secret";
  }
  return source;
}

/** Result of {@link parseEnv}: the env object, or one `  - KEY: message` line per issue. */
export type ParsedEnv = { ok: true; env: Env } | { ok: false; lines: string[] };

/** Every issue is collected (`ALL_ISSUES`), so a bad environment lists all of its problems at once. */
const decodeEnvExit = Schema.decodeUnknownExit(EnvSchema, ALL_ISSUES);
const decodeEnvEffect = Schema.decodeUnknownEffect(EnvSchema, ALL_ISSUES);
const formatIssues = SchemaIssue.makeFormatterStandardSchemaV1();

/** One `  - KEY: message` line per issue; a cross-field rule has no path and reads `(env)`. */
function issueLines(issue: SchemaIssue.Issue): string[] {
  return formatIssues(issue).issues.map(
    (item) => `  - ${(item.path ?? []).map(String).join(".") || "(env)"}: ${item.message}`,
  );
}

/**
 * Pure: validates a raw variable map (no `process.env`, no exit). `rawEnv()` is the
 * production source; the tests feed their own maps.
 */
export function parseEnv(source: Record<string, string | undefined>): ParsedEnv {
  return Exit.match(decodeEnvExit(source), {
    onSuccess: (env): ParsedEnv => ({ ok: true, env }),
    onFailure: (cause): ParsedEnv => ({
      ok: false,
      // Only a SchemaError is expected; anything else (a defect) is still reported, never swallowed.
      lines: Option.match(Cause.findErrorOption(cause), {
        onNone: () => [`  - (env): ${Cause.pretty(cause)}`],
        onSome: (error) => issueLines(error.issue),
      }),
    }),
  });
}

/**
 * The `  - KEY: message` lines of a {@link AppConfig.config} failure, equal to `parseEnv`'s for
 * the same variables: a schema failure gives one line per issue, a provider that could not be
 * read (a `SourceError`) one `(env)` line.
 */
export function configErrorLines(error: Config.ConfigError): string[] {
  return Schema.isSchemaError(error.cause) ? issueLines(error.cause.issue) : [`  - (env): ${error.cause.message}`];
}

/** The variables the schema knows; nothing else is read from a provider. */
const ENV_KEYS = Object.keys(EnvFields.fields);

/**
 * Reads every known variable from the current `ConfigProvider` (an absent one is left out of
 * the map, exactly like an unset variable), then decodes the map through `EnvSchema` with every
 * issue collected. `Config.schema` itself decodes without `errors: "all"` and stops at the first
 * issue (agent-patterns/effect-config.md §6), so the struct decode stays the schema above,
 * applied in `Config.mapEffect`.
 */
const envConfig: Config.Config<Env> = Config.all(
  EffectRecord.fromIterableWith(ENV_KEYS, (key) => [key, Config.option(Config.String(key))] as const),
).pipe(
  Config.map(EffectRecord.getSomes),
  Config.mapEffect((raw) => decodeEnvEffect(raw).pipe(Effect.mapError((error) => new Config.ConfigError(error)))),
);

/** The process value, once resolved; `env.ts` and `AppConfig.layer` share this one object. */
let processEnv: Env | undefined;

/**
 * The process environment as `Env`, resolved ONCE per process: the root `.env` / `.env.local`
 * are loaded (process env wins; nothing under `NODE_ENV=test`), blank values are dropped and the
 * test rules applied (`rawEnv`), then {@link AppConfig.config} decodes the map. A bad
 * environment prints the block below and exits 1 — fail fast, no stack trace noise.
 */
export function resolveProcessEnv(): Env {
  if (processEnv !== undefined) return processEnv;
  loadRootDotEnv();
  const provider = ConfigProvider.fromUnknown(rawEnv(), { preserveEmptyStrings: true });
  const exit = Effect.runSyncExit(envConfig.parse(provider));
  if (Exit.isFailure(exit)) {
    const lines = Option.match(Cause.findErrorOption(exit.cause), {
      onNone: () => [`  - (env): ${Cause.pretty(exit.cause)}`],
      onSome: configErrorLines,
    });
    console.error(
      ["Invalid environment variables — check your .env (template: .env.example):", ...lines].join("\n"),
    );
    return process.exit(1);
  }
  processEnv = exit.value;
  return processEnv;
}

/**
 * The application configuration as a service (`docs/EFFECT.md` E7). Its shape is `Env`, the
 * object `env.ts` exports: the decoded variables plus every derived field.
 */
export class AppConfig extends Context.Service<AppConfig, Env>()("toon/api/config/AppConfig") {
  /** The configuration read from the current `ConfigProvider`; fails with a `Config.ConfigError`. */
  static readonly config: Config.Config<Env> = envConfig;

  /** The process value (`resolveProcessEnv`): the same object as `env`, one temp test DB per process. */
  static readonly layer: Layer.Layer<AppConfig> = Layer.sync(AppConfig, resolveProcessEnv);

  /**
   * Explicit raw values: no `process.env`, no dotenv, no test rules, `""` kept as a value
   * (as `parseEnv` keeps it). A bad map fails the layer with a `Config.ConfigError`.
   */
  static layerFrom(values: Readonly<Record<string, string | undefined>>): Layer.Layer<AppConfig, Config.ConfigError> {
    return Layer.effect(
      AppConfig,
      envConfig.parse(ConfigProvider.fromUnknown(values, { preserveEmptyStrings: true })),
    );
  }
}
