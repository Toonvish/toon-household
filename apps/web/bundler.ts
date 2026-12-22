/** What `build.ts` and `dev.ts` share: the root `.env` and the resolver plugin. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import type { BunPlugin } from "bun";

export const WEB_DIR = import.meta.dir;
export const PUBLIC_DIR = join(WEB_DIR, "public");
const REPO_ROOT = join(WEB_DIR, "../..");

/**
 * The one `.env` lives in the monorepo root, and Bun only loads the one beside `package.json`. A variable that is set in
 * the environment wins, also when it is set to the empty string (`PUBLIC_API_URL=""` is what the image build relies on).
 */
export function loadRootEnv(): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {};
  for (const name of [".env", ".env.local"]) {
    const file = join(REPO_ROOT, name);
    if (existsSync(file)) Object.assign(env, parseEnv(readFileSync(file, "utf8")));
  }
  return { ...env, ...process.env };
}

/** Files of `public/` keep their absolute URL (`/fonts/…` in the stylesheet): they are served as they are. */
const publicFiles: BunPlugin = {
  name: "public-files",
  setup(build) {
    build.onResolve({ filter: /^\/(fonts|icons)\// }, (args) => ({ path: args.path, external: true }));
  },
};

export default publicFiles;
