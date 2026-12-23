/**
 * The files the Effect migration pulls into the API's import cycle (plan `docs/plans/e2-api-core-services.md` P21;
 * CLAUDE.md "API import cycle"). `apps/api/test/import-order.test.ts` is pinned unchanged, so these entries get a
 * guard of their own in the same shape: one fresh `bun -e` process per entry, `NODE_ENV=test`, the entry imported
 * FIRST, then `./src/runtime.ts`, then `runtime.runPromise(Effect.void)`, which builds the whole `AppLayer` after
 * that import order (under `NODE_ENV=test` on the child's own temp DB; `Database.layer` never closes there). A
 * static initializer or composition file that reads an imported binding in its TDZ dies here with "Cannot access
 * '…' before initialization".
 *
 * E2-T03 lists the composition (`config`, `database`, `infra`, the core services layer, `runtime`); E2-T05 adds
 * `./src/db/migrate.ts` (the module adapter's slot until E5-T09 deleted it; it holds `migrateDatabase`) and `./src/core/services/media/references.ts` (`UploadReferences`), E2-T12 the middlewares, the core routes and the services they reach,
 * E3-T01 the recipe module's composition (`./src/modules/recipe/layer.ts`) and `./src/modules/recipe/migrate.ts`,
 * E3-T13 three recipe service files (`recipes.service.ts`, `import/url/fetch.ts`, `ocr/index.ts`; never the route files),
 * E4-T01 the finance module's composition (`./src/modules/finance/layer.ts`), its bridge runner (`bridge.ts`, deleted by
 * E8-T06 with the test doors moving to `apps/api/test/support/bridges/`; replaced by the leaf `http.ts`, plan e8 P8) and its
 * clock (`lib/clock.ts`),
 * E4-T09 the finance middleware, `setup.ts`, `seed.ts` and the converted service files (probed one by one in a fresh
 * process; the eight finance route files die when imported first, the E3 shape, and are NOT entries: they join
 * `docs/open-work.md` O-6, plan e4 P13),
 * E7-T11 the HTTP app (`src/http/app.ts`), the server (`src/http/server.ts`), the leaf middleware vocabulary
 * (`src/http/middleware.ts`) and the two module `routes/index.ts` (plan `docs/plans/e7-http-api.md` P15).
 * M8-T02 (plan `docs/plans/m8-calendar-module.md` P23) adds the calendar module: its manifest, composition, hooks and
 * seed by name, and every route file (`src/modules/calendar/routes/*.ts` but the leaf `*.api.ts`) and every service
 * file (`src/modules/calendar/services/**`) by READING the directories, so the lanes that add files never edit this test.
 */
import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const API_ROOT = resolve(import.meta.dir, "..");

/** Every `.ts` file under `dir` (relative to the API root, `./`-prefixed), sorted; `keep` filters by file name. */
function sourceFilesUnder(dir: string, keep: (name: string) => boolean = () => true): string[] {
  const absolute = join(API_ROOT, dir);
  return readdirSync(absolute, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts") && keep(entry.name))
    .map((entry) => `./${relative(API_ROOT, join(entry.parentPath, entry.name))}`)
    .sort();
}

/** The calendar route files (M8, P23): every `*.ts` of `routes/` that is not a leaf `*.api.ts`. */
const CALENDAR_ROUTE_FILES = sourceFilesUnder("src/modules/calendar/routes", (name) => !name.endsWith(".api.ts"));
/** The calendar service files (M8): everything under `services/`. */
const CALENDAR_SERVICE_FILES = sourceFilesUnder("src/modules/calendar/services");
/** The modules of M11 (ADR 0022): manifest, composition and seed, then every route and service file, read from the tree. */
const M11_MODULES = ["contracts", "notes", "pantry"];
const M11_FILES = M11_MODULES.flatMap((id) => [
  ...["index", "layer", "seed"].map((name) => `./src/modules/${id}/${name}.ts`),
  ...sourceFilesUnder(`src/modules/${id}/routes`, (name) => !name.endsWith(".api.ts")),
  ...sourceFilesUnder(`src/modules/${id}/services`),
]);

async function importThenBuildInFreshProcess(specifier: string): Promise<{ code: number; stderr: string }> {
  const script = [
    `await import(${JSON.stringify(specifier)});`,
    `const { runtime } = await import("./src/runtime.ts");`,
    `const { Effect } = await import("effect");`,
    `await runtime.runPromise(Effect.void);`,
  ].join(" ");
  const proc = Bun.spawn(["bun", "-e", script], {
    cwd: API_ROOT,
    env: { ...process.env, NODE_ENV: "test", SESSION_SECRET: "0123456789abcdef0123456789abcdef" },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
  return { code, stderr };
}

describe("the calendar files are found on disk (M8, P23)", () => {
  test("the route directory holds the index files and the service directory the members service", () => {
    expect(CALENDAR_ROUTE_FILES).toContain("./src/modules/calendar/routes/index.ts");
    expect(CALENDAR_ROUTE_FILES).toContain("./src/modules/calendar/routes/core.index.ts");
    expect(CALENDAR_ROUTE_FILES).toContain("./src/modules/calendar/routes/waste.index.ts");
    expect(CALENDAR_ROUTE_FILES.some((file) => file.endsWith(".api.ts"))).toBe(false);
    expect(CALENDAR_SERVICE_FILES).toContain("./src/modules/calendar/services/members.ts");
  });
});

describe("import order does not matter for the Effect composition", () => {
  for (const entry of [
    // E2-T03: the configuration, the database service, the composition files and the runtime
    "./src/config.ts",
    "./src/db/database.ts",
    "./src/infra.ts",
    "./src/core/services/layer.ts",
    "./src/runtime.ts",
    // E2-T05 and E5-T09: db/migrate.ts (it took the module adapter's entry when E5 deleted that file) and the first core service
    "./src/db/migrate.ts",
    "./src/core/services/media/references.ts",
    // E2-T12: the middlewares (factories the routers call at module scope), the core routes, the services they
    // reach and the two module manifests
    "./src/middleware/household.ts",
    "./src/middleware/module.ts",
    "./src/middleware/verifiedEmail.ts",
    "./src/middleware/originGuard.ts",
    "./src/core/routes/auth.ts",
    "./src/core/routes/households.ts",
    "./src/core/services/households/households.service.ts",
    "./src/core/services/auth/sessions.ts",
    "./src/modules/finance/index.ts",
    "./src/modules/recipe/index.ts",
    // E3-T01: the recipe module's composition (hoisted area functions, `ImportCapabilities`) and the fold backfill
    // (`foldBackfill`, imported by `scripts/legacy/recipe.ts` without the manifest)
    "./src/modules/recipe/layer.ts",
    "./src/modules/recipe/migrate.ts",
    // E3-T13: the three recipe service files that load first and build the `AppLayer` (plan e3 P17). The route files
    // were not entries until E7 (imported first they died on the pre-E7 tree: `routes/index.ts` read the Hono routers
    // at module scope); E7-T13 lists them below, `*.api.ts` and handler layers being hoisted and lazy since E7-T11.
    "./src/modules/recipe/services/recipes/recipes.service.ts",
    "./src/modules/recipe/services/import/url/fetch.ts",
    "./src/modules/recipe/services/ocr/index.ts",
    // E4-T01: the finance module's composition (hoisted area functions, `withFinanceServices`), the leaf of the
    // participant gate (`http.ts`, which took the slot of the deleted bridge runner at E8-T06, plan e8 P8) and the
    // module clock (`financeTimeMillis`; plan e4 P13)
    "./src/modules/finance/layer.ts",
    "./src/modules/finance/http.ts",
    "./src/modules/finance/lib/clock.ts",
    // E4-T09: the finance middleware, the setup and seed files and every converted service file load first and
    // build the `AppLayer` (plan e4 P13). The route files are NOT entries (see the header).
    "./src/modules/finance/middleware.ts",
    "./src/modules/finance/setup.ts",
    "./src/modules/finance/seed.ts",
    "./src/modules/finance/services/categories/categories.service.ts",
    "./src/modules/finance/services/ledger/balance.service.ts",
    "./src/modules/finance/services/ledger/dateRange.ts",
    "./src/modules/finance/services/ledger/idempotency.ts",
    "./src/modules/finance/services/ledger/settlements.service.ts",
    "./src/modules/finance/services/ledger/summary.service.ts",
    "./src/modules/finance/services/ledger/transactions.service.ts",
    "./src/modules/finance/services/participants/participants.service.ts",
    "./src/modules/finance/services/plan/accrual.service.ts",
    "./src/modules/finance/services/plan/plan.service.ts",
    "./src/modules/finance/services/plan/scheduler.ts",
    "./src/modules/finance/services/settings/settings.service.ts",
    "./src/modules/finance/services/tags/tags.service.ts",
    // E7-T13: every route file as the FIRST import of a process (the ones the pre-E7 tree could not take, plan e7 section 9)
    "./src/modules/recipe/routes/recipes.ts",
    "./src/modules/recipe/routes/imports.ts",
    "./src/modules/recipe/routes/shopping.ts",
    "./src/modules/recipe/routes/plan.ts",
    "./src/modules/recipe/routes/cards.ts",
    "./src/modules/recipe/routes/share.ts",
    "./src/modules/finance/routes/balance.ts",
    "./src/modules/finance/routes/categories.ts",
    "./src/modules/finance/routes/participants.ts",
    "./src/modules/finance/routes/plan.ts",
    "./src/modules/finance/routes/settlements.ts",
    "./src/modules/finance/routes/tags.ts",
    "./src/modules/finance/routes/transactions.ts",
    "./src/core/routes/members.ts",
    "./src/core/routes/invites.ts",
    "./src/core/routes/modules.ts",
    "./src/core/routes/system.ts",
    // E7-T11: the HTTP app and server (Hono gone), the leaf middleware vocabulary and the two module route indexes
    // (their hoisted API and handler lists; plan docs/plans/e7-http-api.md P15)
    "./src/http/app.ts",
    "./src/http/server.ts",
    "./src/http/middleware.ts",
    "./src/modules/recipe/routes/index.ts",
    "./src/modules/finance/routes/index.ts",
    // M8-T02: the calendar module's manifest, composition, hooks and seed, then its route and service files (read from the tree)
    "./src/modules/calendar/index.ts",
    "./src/modules/calendar/layer.ts",
    "./src/modules/calendar/hooks.ts",
    "./src/modules/calendar/seed.ts",
    ...M11_FILES,
    ...CALENDAR_ROUTE_FILES,
    ...CALENDAR_SERVICE_FILES,
  ]) {
    test(`${entry} loads first in a fresh process and the AppLayer builds after it`, async () => {
      const { code, stderr } = await importThenBuildInFreshProcess(entry);
      expect(stderr).not.toContain("before initialization");
      expect(stderr).not.toContain("ReferenceError");
      expect(code).toBe(0);
    });
  }
});

/**
 * E7-T11 (plan `docs/plans/e7-http-api.md` P15): the HTTP app's route layer builds after each of these files was
 * imported FIRST. One fresh process per entry: the entry, then `./src/http/app.ts`, then one `app.request` of
 * `/api/health`, whose first call builds the `AppLayer` and then `appRoutesLayer()` (every API, handler layer and
 * middleware layer, the module routes and their assertion). A module-scope read in a TDZ, or a group without its
 * handler, fails the request instead of answering 200.
 */
async function importThenServeInFreshProcess(
  specifier: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const script = [
    `await import(${JSON.stringify(specifier)});`,
    `const { app } = await import("./src/http/app.ts");`,
    `const response = await app.request("/api/health");`,
    `console.log("status=" + response.status);`,
  ].join(" ");
  const proc = Bun.spawn(["bun", "-e", script], {
    cwd: API_ROOT,
    env: { ...process.env, NODE_ENV: "test", SESSION_SECRET: "0123456789abcdef0123456789abcdef" },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { code, stdout, stderr };
}

describe("import order does not matter for the HTTP app's route layer", () => {
  for (const entry of [
    "./src/http/app.ts",
    "./src/index.ts",
    "./src/http/server.ts",
    "./src/modules/recipe/routes/index.ts",
    "./src/modules/finance/routes/index.ts",
    "./src/modules/recipe/index.ts",
    "./src/modules/finance/index.ts",
    "./src/modules/calendar/routes/index.ts",
    "./src/modules/calendar/index.ts",
    ...M11_MODULES.flatMap((id) => [`./src/modules/${id}/routes/index.ts`, `./src/modules/${id}/index.ts`]),
  ]) {
    test(`${entry} loads first in a fresh process and app.request("/api/health") answers 200 after it`, async () => {
      const { code, stdout, stderr } = await importThenServeInFreshProcess(entry);
      expect(stderr).not.toContain("before initialization");
      expect(stderr).not.toContain("ReferenceError");
      expect(stdout).toContain("status=200");
      expect(code).toBe(0);
    });
  }
});
