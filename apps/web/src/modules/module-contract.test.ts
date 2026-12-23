/**
 * What a module without special cases promises (SPEC §2, D9; ADR 0020, 0022), for contracts, notes and pantry at once; a new
 * module of that kind is one line in `MODULES`. There is no DOM in `bun test`, so the screen checks read the sources, and the
 * screens come from `routes.tsx` itself. `manifest.test.ts` of each module imports its manifest FIRST, which is the other
 * half of "the static import graph stays shell-free".
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AnyRoute } from "@tanstack/react-router";
import { SHARED_PATH_PREFIX } from "@toon/shared";
import { activeModule, dockItems, isTopScreen } from "@/components/layout/nav-items";
import { WEB_MODULES } from "@/modules";
import { buildPersistPolicy } from "@/modules/persist";
import type { WebModule } from "@/modules/types";
import { contractsKeys, contractsOverviewQuery } from "./contracts/lib/queries";
import { notesKeys, notesQuery } from "./notes/lib/queries";
import { pantryItemsQuery, pantryKeys } from "./pantry/lib/queries";

const HOUSEHOLD = "11111111-1111-4111-8111-111111111111";
const MODULES = [
  { id: "contracts", readKey: contractsOverviewQuery(HOUSEHOLD).queryKey, allKey: contractsKeys.all(HOUSEHOLD) },
  { id: "notes", readKey: notesQuery(HOUSEHOLD).queryKey, allKey: notesKeys.all(HOUSEHOLD) },
  { id: "pantry", readKey: pantryItemsQuery(HOUSEHOLD).queryKey, allKey: pantryKeys.all(HOUSEHOLD) },
] as const;

function childrenOf(route: AnyRoute): readonly AnyRoute[] {
  return (route.children ?? []) as readonly AnyRoute[];
}
function fullPaths(route: AnyRoute, prefix = ""): string[] {
  const own = (route.options as { path?: string }).path ?? "";
  const joined = `${prefix}/${own}`.replace(/\/+/g, "/").replace(/(.)\/$/, "$1");
  return [joined, ...childrenOf(route).flatMap((child) => fullPaths(child, joined))];
}

for (const { id, readKey, allKey } of MODULES) {
  const module = (WEB_MODULES as readonly WebModule[]).find((candidate) => candidate.id === id)!;
  const dir = join(import.meta.dir, id);
  const read = (rel: string) => readFileSync(join(dir, rel), "utf8");
  const screens = [...read("routes.tsx").matchAll(/import\(\s*"\.\/(features\/[^"]+)"\s*\)/g)].map(
    (match) => `${match[1]}.tsx`,
  );
  const sharedScreens = existsSync(join(dir, "shared-routes.tsx"))
    ? [...read("shared-routes.tsx").matchAll(/import\(\s*"\.\/(features\/[^"]+)"\s*\)/g)].map(
        (match) => `${match[1]}.tsx`,
      )
    : [];
  const paths = [
    ...fullPaths(module.route),
    ...(module.sharedRoutes ?? []).flatMap((route) => fullPaths(route, SHARED_PATH_PREFIX)),
  ];

  /** The file and every file of the module it imports statically. */
  function graph(entry: string, seen = new Set<string>()): Set<string> {
    if (seen.has(entry)) return seen;
    seen.add(entry);
    for (const [, target] of read(entry).matchAll(/^(?:import|export)[^;]*?from "([^"]+)";/gm)) {
      const own = `@/modules/${id}/`;
      if (!target!.startsWith(".") && !target!.startsWith(own)) continue;
      const base = target!.startsWith(own) ? target!.slice(own.length) : join(dirname(entry), target!);
      const file = [base, `${base}.ts`, `${base}.tsx`].find(
        (path) => /\.tsx?$/.test(path) && existsSync(join(dir, path)),
      );
      if (file === undefined) throw new Error(`${id}/${entry} imports ${target}, which is no file`);
      graph(file, seen);
    }
    return seen;
  }

  describe(`${id}: navigation`, () => {
    test("every section and everything the + creates is a route; a section is a top screen, a form is not", () => {
      for (const { to } of [...module.sections, ...(module.createActions ?? [])]) expect(paths).toContain(to);
      for (const { to } of module.sections) expect(isTopScreen(to, [module])).toBe(true);
      for (const { to } of module.createActions ?? []) expect(isTopScreen(to, [module])).toBe(false);
    });

    test("every screen is lazy", () => {
      expect(screens).toHaveLength(childrenOf(module.route).length);
      for (const route of childrenOf(module.route)) {
        const component = (route.options as { component?: { preload?: unknown } }).component;
        expect(typeof component?.preload).toBe("function");
      }
    });

    test("the pages behind share links are lazy, below /shared/<id>, in the module's colour and no top screen", () => {
      expect(sharedScreens).toHaveLength((module.sharedRoutes ?? []).length);
      for (const route of module.sharedRoutes ?? []) {
        const { path, component } = route.options as { path: string; component?: { preload?: unknown } };
        expect(path).toMatch(new RegExp(`^${id}/\\$token(/|$)`));
        expect(typeof component?.preload).toBe("function");
        expect(activeModule(`${SHARED_PATH_PREFIX}/${path}`, WEB_MODULES)?.id).toBe(id);
        expect(isTopScreen(`${SHARED_PATH_PREFIX}/${path}`, WEB_MODULES)).toBe(false);
      }
      for (const screen of sharedScreens) expect(read(screen), screen).toMatch(/<ScreenHeader[\s>]/);
    });

    test("it can stand in the dock, in a tone of its own", () => {
      const items = dockItems({ pathname: `/${id}`, modules: WEB_MODULES, enabledModuleIds: [id] });
      expect(items.map((item): string => item.to)).toEqual(["/", `/${id}`, "/modules"]);
      expect(items[1]).toMatchObject({ isActive: true, tone: module.tone });
      expect((WEB_MODULES as readonly WebModule[]).filter((other) => other.tone === module.tone)).toHaveLength(1);
    });
  });

  describe(`${id}: sources`, () => {
    test("every screen has the shell's header, a way back exactly below the sections", () => {
      const sections = new Set(module.sections.map((section) => section.to));
      const files = childrenOf(module.route).map((route) => {
        const full = `/${id}/${(route.options as { path: string }).path}`.replace(/\/+$/, "");
        return { full, source: [...graph(screens[childrenOf(module.route).indexOf(route)]!)].map(read).join("\n") };
      });
      for (const { full, source } of files) {
        expect(source, full).toMatch(/<ScreenHeader[\s>]/);
        if (!sections.has(full as never)) expect(source, full).toMatch(/\bback(?:=[{"]|: \{)/);
      }
    });

    test("the manifest's static graph reaches neither the shell, the registry nor a screen", () => {
      for (const file of graph("index.ts")) {
        expect(file).not.toStartWith("features/");
        expect(read(file), file).not.toMatch(
          /from "(@\/components\/layout[^"]*|@\/modules|@\/modules\/index|@\/modules\/shopping)"/,
        );
      }
    });

    test("no other module's directory and no unprefixed link", () => {
      const others = WEB_MODULES.map((other) => other.id).filter((other) => other !== id);
      for (const entry of ["index.ts", ...screens, ...sharedScreens]) {
        for (const file of graph(entry)) {
          const source = read(file);
          for (const other of others) expect(source, file).not.toContain(`"@/modules/${other}/`);
          for (const [, target] of source.matchAll(/\bto(?:=|: )"(\/[^"]*)"/g)) {
            expect(paths, `${file}: ${target}`).toContain(target!);
          }
        }
      }
    });
  });

  describe(`${id}: offline`, () => {
    const policy = buildPersistPolicy([module]);
    const persists = (queryKey: readonly unknown[], status = "success") =>
      policy.shouldDehydrateQuery({ queryKey, state: { status, data: {} } } as never);

    test("the one read persists, nothing beside it", () => {
      expect(readKey.slice(0, 4)).toEqual(["toon", "household", HOUSEHOLD, id]);
      expect(persists(readKey)).toBe(true);
      expect(persists(readKey, "error")).toBe(false);
      expect(persists(allKey)).toBe(false);
      expect(persists([...allKey, "other"])).toBe(false);
      expect(persists(["toon", "household", HOUSEHOLD, "finance", "transactions"])).toBe(false);
    });

    test("writes are online only: no outbox, and a paused write is dropped", () => {
      expect(module.persistMutationNamespaces).toBeUndefined();
      expect(module.mutationDefaults).toBeUndefined();
      const paused = { options: { mutationKey: [...allKey, "tick"] }, state: { status: "pending", isPaused: true } };
      expect(policy.shouldDehydrateMutation(paused as never)).toBe(false);
    });
  });
}
