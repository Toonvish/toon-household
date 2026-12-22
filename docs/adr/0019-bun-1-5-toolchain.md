# 0019: Bun 1.5 replaces third-party tools and libraries; the app compiles to one executable (refines D7, D11)

Date: 2026-12-22

## Context

Bun 1.5.0 (2026-12-18) ships a type checker (`bun check`), a linter (`bun lint`), a formatter (`bun fmt`), an image API
(`Bun.Image`) and an ahead-of-time compiler for executables (`bun compile`, marked experimental). The owner asked to replace
every third-party library Bun can replace, and to find out whether the app can be deployed as an executable.

## Decision

1. **What was replaced.**

   | before | now |
   | --- | --- |
   | `typescript` (`tsc`) | `bun check`, all six projects at once (`scripts/typecheck.ts`) |
   | nothing | `bun run lint` (default rules, a CI step), `bun run fmt` (120 columns; the whole tree was formatted once, Markdown excepted) |
   | `@libsql/client` | `apps/api/src/db/sqlite.ts`, an asynchronous client with a connection pool over `bun:sqlite` |
   | `sharp` | `Bun.Image` (thumbnails, OCR preprocessing); `rsvg-convert` for `bun run icons` |
   | `vite`, `@vitejs/plugin-react`, `@tailwindcss/vite` | `apps/web/build.ts` (`Bun.build`), `apps/web/dev.ts` (`Bun.serve` with HMR) and `bun-plugin-tailwind` |
   | `vite-plugin-pwa` (workbox) | the hand-written worker `apps/web/sw/sw.ts` with its rules in `apps/web/sw/rules.ts` |

2. **What stays**, because Bun has no equivalent: `effect` and `@effect/platform-bun` (E1), `drizzle-orm` and `drizzle-kit`,
   `arctic`, `unpdf`, React, TanStack, `tailwindcss`, `lucide-react`, `clsx`, `zxing-wasm`.
3. **Not `drizzle-orm/bun-sqlite`.** That driver is synchronous and commits before an asynchronous transaction callback has
   finished. The client keeps the interface drizzle's libSQL session speaks (`apps/api/src/db/drizzle.ts`). Every connection
   gets `foreign_keys = ON`: `bun:sqlite` has it off, libSQL had it on.
4. **Migration `0003` is edited.** Its two `ALTER COLUMN … TO …` are libSQL's own syntax; they are SQLite's `DROP NOT NULL` now,
   with the same resulting schema. A database that has run `0003` never runs it again.
5. **`bun run compile`** builds `dist/toon-household`: the API with the web app and the migrations inside, the operator scripts
   as subcommands (`apps/api/main.ts`). `docker/Dockerfile.compiled` puts it into an image. **The published image stays the one
   of the root `Dockerfile`**; switching is the owner's decision (`docs/open-work.md` D-8).

## Consequences

- **Turso is gone.** `DATABASE_URL` must be a local file; a remote URL is refused at boot. `DATABASE_AUTH_TOKEN` is ignored.
- **AVIF, HEIC and TIFF are not decoded on Linux** (sharp read AVIF and TIFF). Such an upload is shown as the original instead
  of a thumbnail, and photo import answers `415`. The URL import no longer asks sites for AVIF.
- OCR preprocessing has no contrast stretch any more. On five synthetic English pages (normal, dim, very dim, low contrast,
  small) tesseract found the same share of words with both; real German cookbook photos were not compared.
- `db:studio` is gone: drizzle-kit connects only through `@libsql/client` or `better-sqlite3`.
- `VITE_API_URL` is no longer an alias of `PUBLIC_API_URL`.
- The Vite app's installed service worker is replaced in place: the new one takes over through `SKIP_WAITING`, deletes the
  `workbox-precache*` caches and keeps the two runtime caches. Checked in Chromium, with offline use and a second update.
- An existing database opens unchanged, and the libSQL client can still read it afterwards, so a rollback is possible. Checked
  with a database migrated by the previous code.
- `print.css` lies in the one stylesheet instead of a lazy one, so its rules apply to every printed screen from the start.
- Measured on the developer machine (x86_64): a clean `node_modules` 226 MB (447 MB before); type check 0.3 s (2.4 s); web
  build 0.2 s; all JS 462 kB gzipped in 53 files (472 kB in 104), the part loaded first 291 kB (279 kB).

  | | from source | compiled |
  | --- | --- | --- |
  | image with German OCR | 800 MB | 439 MB |
  | the same, compressed | 210 MB | 129 MB |
  | start until healthy | 148 ms | 16 ms |
  | resident memory after a smoke run with one PDF and one photo | 160 MB | 79 MB |

- Limits of the executable: the compiler is experimental and does not cross-compile (an arm64 image needs an arm64 builder),
  and `migrate:legacy` and `finance:import-xlsx` are not in it.
