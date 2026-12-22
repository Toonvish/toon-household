/**
 * Type-checks every workspace project with `bun check` (ADR 0019), all of them at once. Fails with a non-zero exit code if
 * any project has type errors.
 *
 * apps/web is FOUR projects, not one: its files run in four different runtimes and the checker has one global scope per
 * program, so each gets its own `types` and `lib`. Adding a project to apps/web means adding a line here — nothing
 * discovers them.
 */
const projects: Array<[dir: string, config: string]> = [
  ["packages/shared", "tsconfig.json"],
  ["apps/api", "tsconfig.json"],
  ["apps/web", "tsconfig.json"],
  ["apps/web", "tsconfig.test.json"],
  ["apps/web", "tsconfig.node.json"],
  ["apps/web", "tsconfig.sw.json"],
];
const root = new URL("../", import.meta.url).pathname;

const results = await Promise.all(
  projects.map(async ([dir, config]) => {
    const proc = Bun.spawn([process.execPath, "check", "-p", config, "--no-script", "--noEmit"], {
      cwd: `${root}${dir}`,
      stdout: "pipe",
      stderr: "pipe",
    });
    const [stdout, stderr, code] = await Promise.all([proc.stdout.text(), proc.stderr.text(), proc.exited]);
    return { name: `${dir}/${config}`, output: (stdout + stderr).trim(), code };
  }),
);
for (const { name, output } of results) console.log(`[typecheck] ${name}\n${output}`);

if (results.some(({ code }) => code !== 0)) {
  console.error("[typecheck] FAILED");
  process.exit(1);
}
console.log("[typecheck] OK");
