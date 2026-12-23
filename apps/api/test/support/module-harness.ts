/**
 * The harness of the modules without a harness of their own (ADR 0022: contracts, notes, pantry): households through the real
 * core routes on the shared process `db` (ADR 0009) with the module enabled as an admin does it, a caller bound to the
 * household, and the two sweeps every module needs: the cross-household one (SPEC D8) and the web's decode (E6).
 */
import { expect } from "bun:test";
import { Schema } from "effect";
import { httpApiRoutes } from "../../src/http/app.ts";
import { type TestUser, body, call, createPlainHousehold, createUser } from "./finance-harness.ts";

export type NewModule = "contracts" | "notes" | "pantry";

export async function enableModule(owner: TestUser, householdId: string, module: string): Promise<void> {
  const response = await call(`/api/households/${householdId}/modules/${module}`, {
    method: "POST",
    cookie: owner.cookie,
  });
  if (response.status !== 200) throw new Error(`enable ${module}: ${response.status} ${await response.text()}`);
}

export interface ModuleSide {
  owner: TestUser;
  householdId: string;
  /** A request below `/api/households/<id>/<module>` as the owner (or `cookie`). */
  send: (method: string, path: string, payload?: unknown, cookie?: string) => Promise<Response>;
  /** `send`, which must answer `status`; the JSON body, or `null` for 204. */
  ok: <T>(status: number, method: string, path: string, payload?: unknown) => Promise<T>;
}

export async function moduleSide(module: NewModule, label: string): Promise<ModuleSide> {
  const owner = await createUser(label);
  const householdId = await createPlainHousehold(owner, `${label} ${crypto.randomUUID().slice(0, 8)}`);
  await enableModule(owner, householdId, module);
  const send: ModuleSide["send"] = (method, path, payload, cookie = owner.cookie) =>
    call(`/api/households/${householdId}/${module}${path}`, { method, cookie, body: payload });
  return {
    owner,
    householdId,
    send,
    ok: async <T>(status: number, method: string, path: string, payload?: unknown): Promise<T> => {
      const response = await send(method, path, payload);
      if (response.status !== status) {
        throw new Error(`${method} ${path}: ${response.status} instead of ${status} ${await response.text()}`);
      }
      return (status === 204 ? null : await response.json()) as T;
    },
  };
}

/** `[status, code]` of a refusal. */
export async function refusal(response: Response): Promise<[number, string | undefined]> {
  const payload = await body<{ error?: { code?: string } }>(response);
  return [response.status, payload.error?.code];
}

/** `[path, i18n key]` of a 422's details. */
export async function issues(response: Response): Promise<Array<[string, string | undefined]>> {
  expect(response.status).toBe(422);
  const payload = await body<{ error: { details: Array<{ path: string; i18n?: { key: string } }> } }>(response);
  return payload.error.details.map((issue) => [issue.path, issue.i18n?.key]);
}

/**
 * The web decodes a read with the response schema and `disableChecks`; that must be the identity on what the API sends
 * (CLAUDE.md "One web runtime; API calls are described once"): a key the schema lacks would be stripped silently.
 */
export function expectWire(schema: Schema.Decoder<unknown, never>, payload: unknown): void {
  expect(Schema.decodeUnknownSync(schema, { disableChecks: true })(payload)).toEqual(payload);
}

/** `["PATCH", "/items/:itemId"]` of every route the module serves with an id, read from the served routes. */
export function byIdRoutes(module: NewModule): Array<[method: string, path: string]> {
  const prefix = `/api/households/:householdId/${module}`;
  return [...new Set(httpApiRoutes())]
    .map((entry) => entry.split(" ") as [string, string])
    .filter(([, path]) => path.startsWith(`${prefix}/`) && path.slice(prefix.length).includes(":"))
    .map(([method, path]) => [method, path.slice(prefix.length)]);
}

/** Every by-id route under `mine`, addressed with the ids of another household, answers 404 `not_found`. */
export async function sweepForeignIds(
  module: NewModule,
  mine: ModuleSide,
  foreignIds: Record<string, string>,
  payloads: Record<string, unknown>,
): Promise<number> {
  const routes = byIdRoutes(module);
  for (const [method, path] of routes) {
    const target = path.replace(/:(\w+)/g, (_match, name: string) => {
      const id = foreignIds[name];
      if (id === undefined) throw new Error(`no foreign id for :${name} of ${method} ${path}`);
      return id;
    });
    const response = await (async () => {
      if (!path.endsWith("/photos")) return mine.send(method, target, payloads[`${method} ${path}`]);
      const { app } = await import("../../src/index.ts");
      return app.request(`/api/households/${mine.householdId}/${module}${target}`, {
        method,
        headers: { Cookie: mine.owner.cookie },
        body: pngForm(),
      });
    })();
    expect(await refusal(response), `${method} ${path}`).toEqual([404, "not_found"]);
  }
  return routes.length;
}

/** The smallest PNG the upload sniffer takes, as the browser's multipart body. */
export function pngForm(): FormData {
  const bytes = Uint8Array.from(
    atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/gEBjT4uAAAAAElFTkSuQmCC"),
    (char) => char.charCodeAt(0),
  );
  const form = new FormData();
  form.append("file", new File([bytes], "rechnung.png", { type: "image/png" }));
  return form;
}
