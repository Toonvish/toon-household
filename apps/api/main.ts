/**
 * The entry point of the compiled executable (`bun run compile`, ADR 0019): the API with the web app and the migrations
 * inside, plus the operator scripts as subcommands, because an executable cannot run a script file of its own.
 *
 *   toon-household [serve]                         the server; the default
 *   toon-household health                          exit 0 when the server on API_PORT answers (the image's HEALTHCHECK)
 *   toon-household migrate | seed | plan-run | uploads-gc | localize-images | reset-password  [arguments]
 *
 * Every import is dynamic: a script's pre-steps (the `SESSION_SECRET` placeholder of `migrate`, the production refusal of
 * `seed`) must run before the modules that read the environment or open the database (CLAUDE.md "The scripts are Effect
 * programs"). The one-off imports (`migrate:legacy`, `finance:import-xlsx`) run from the repo only.
 */
const COMMANDS: Record<string, () => Promise<unknown>> = {
  serve: () => import("./src/index.ts"),
  health: () =>
    fetch(`http://127.0.0.1:${process.env.API_PORT ?? 3001}/api/health`).then(
      (response) => process.exit(response.ok ? 0 : 1),
      () => process.exit(1),
    ),
  migrate: () => import("./scripts/migrate.ts").then((script) => script.run()),
  seed: () => import("./scripts/seed.ts").then((script) => script.run()),
  "plan-run": () => import("./scripts/plan-run.ts").then((script) => script.run()),
  "uploads-gc": () => import("./scripts/uploads-gc.ts").then((script) => script.run()),
  "localize-images": () => import("./scripts/localize-images.ts").then((script) => script.run()),
  "reset-password": () => import("./scripts/reset-password.ts").then((script) => script.run()),
};

// The scripts read `process.argv.slice(2)`, so the subcommand is taken out of it.
const [name = "serve"] = process.argv.splice(2, 1);
const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
if (command === undefined) {
  console.error(`Unknown command "${name}". Commands: ${Object.keys(COMMANDS).join(", ")}.`);
  process.exit(2);
}
await command();

export {};
