/**
 * Builds the PWA into `dist/` with Bun's bundler (ADR 0019): the code-split bundle, the stylesheet (Tailwind through
 * `bun-plugin-tailwind`), `public/`, `manifest.webmanifest`, `index.html` and the service worker.
 *
 *   bun run build            (from the root)
 *
 *  - `PUBLIC_API_URL` is inlined. The served app needs it EMPTY or unset: the API's CSP says `connect-src 'self'`.
 *  - No source maps: they would put the whole TypeScript source next to the bundle for anyone with the URL.
 *  - Everything below `/assets/` has a content hash in its name (`staticWeb.ts` serves it as immutable).
 */
import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import tailwind from "bun-plugin-tailwind";
import publicFiles, { loadRootEnv, PUBLIC_DIR, WEB_DIR } from "./bundler.ts";
import { PWA_MANIFEST } from "./pwa-manifest.ts";
import { isPrecached } from "./sw/rules.ts";

const MANIFEST_PATH = "manifest.webmanifest";

export async function buildWeb(outdir: string): Promise<{ files: number; precached: number }> {
  await rm(outdir, { recursive: true, force: true });
  await mkdir(outdir, { recursive: true });
  await cp(PUBLIC_DIR, outdir, { recursive: true });

  const define = {
    "process.env.NODE_ENV": '"production"',
    "process.env.PUBLIC_API_URL": JSON.stringify(loadRootEnv().PUBLIC_API_URL ?? ""),
  };
  const app = await Bun.build({
    entrypoints: [join(WEB_DIR, "src/main.tsx")],
    outdir,
    target: "browser",
    splitting: true,
    // Shared slivers are folded into their neighbours: half the files for the same bytes.
    minChunkSize: 16 * 1024,
    minify: true,
    sourcemap: "none",
    publicPath: "/",
    naming: {
      entry: "assets/[name]-[hash].[ext]",
      chunk: "assets/[name]-[hash].[ext]",
      asset: "assets/[name]-[hash].[ext]",
    },
    define,
    plugins: [publicFiles, tailwind],
  });

  const url = (path: string) => `/${relative(outdir, path)}`;
  const entry = app.outputs.find((output) => output.kind === "entry-point");
  const styles = app.outputs.filter((output) => output.path.endsWith(".css"));
  const stylesheet = styles.find((output) => basename(output.path).startsWith("main-"));
  if (entry === undefined || stylesheet === undefined) throw new Error("the bundle lacks its entry or its stylesheet");
  // The entry's stylesheet already holds the CSS of every lazy chunk (print.css); the copies per chunk are linked nowhere.
  for (const copy of styles) if (copy !== stylesheet) await rm(copy.path);

  await Bun.write(join(outdir, MANIFEST_PATH), JSON.stringify(PWA_MANIFEST));

  const html = await Bun.file(join(WEB_DIR, "index.html")).text();
  const devScript = '    <script type="module" src="/src/main.tsx"></script>\n';
  if (!html.includes(devScript)) throw new Error("index.html lost its /src/main.tsx script");
  const head = [
    `<link rel="manifest" href="/${MANIFEST_PATH}" />`,
    `<link rel="stylesheet" href="${url(stylesheet.path)}" />`,
    ...(await staticImports(entry.path)).map((path) => `<link rel="modulepreload" href="${path}" />`),
    `<script type="module" src="${url(entry.path)}"></script>`,
  ];
  await Bun.write(
    join(outdir, "index.html"),
    html.replace(devScript, "").replace("  </head>", () => `${head.map((line) => `    ${line}\n`).join("")}  </head>`),
  );

  const files = (await readdir(outdir, { recursive: true, withFileTypes: true }))
    .filter((file) => file.isFile())
    .map((file) => relative(outdir, join(file.parentPath, file.name)))
    .sort();
  const precache = await Promise.all(
    files
      .filter(isPrecached)
      .map(async (path) => [`/${path}`, Bun.hash(await Bun.file(join(outdir, path)).bytes()).toString(36)]),
  );
  await Bun.build({
    entrypoints: [join(WEB_DIR, "sw/sw.ts")],
    outdir,
    target: "browser",
    format: "iife",
    minify: true,
    define: { ...define, PRECACHE: JSON.stringify(precache) },
  });
  return { files: files.length + 1, precached: precache.length };
}

/** The chunks the entry imports statically, however deep: preloaded together instead of one round trip per level. */
async function staticImports(entry: string): Promise<string[]> {
  const transpiler = new Bun.Transpiler({ loader: "js" });
  const seen = new Set<string>();
  const visit = async (path: string): Promise<void> => {
    for (const found of transpiler.scanImports(await Bun.file(path).text())) {
      if (found.kind !== "import-statement") continue;
      const file = found.path.startsWith("/") ? join(entry, "../..", found.path) : join(path, "..", found.path);
      const href = `/${relative(join(entry, "../.."), file)}`;
      if (seen.has(href)) continue;
      seen.add(href);
      await visit(file);
    }
  };
  await visit(entry);
  return [...seen];
}

if (import.meta.main) {
  const started = performance.now();
  const { files, precached } = await buildWeb(join(WEB_DIR, "dist"));
  console.log(
    `[build] apps/web/dist: ${files} files, ${precached} precached (${Math.round(performance.now() - started)} ms)`,
  );
}
