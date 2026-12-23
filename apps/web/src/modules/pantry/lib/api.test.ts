/** The pantry client against a stubbed `fetch`: method, path, body, and an id that stays inside one path segment. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import * as api from "./api";

const realFetch = globalThis.fetch;
let calls: Array<[method: string, path: string, body?: unknown]> = [];

beforeEach(() => {
  calls = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: [string, string, unknown?] = [init?.method ?? "GET", new URL(String(input)).pathname];
    if (typeof init?.body === "string") call.push(JSON.parse(init.body));
    calls.push(call);
    return new Response(null, { status: 204 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const BASE = "/api/households/h%2F1/pantry/items";

test("items and their steps", async () => {
  await api.createItem("h/1", { name: "Reis", quantity: 1, place: "pantry" });
  await api.updateItem("h/1", "i/1", { quantity: 2 });
  await api.deleteItem("h/1", "i?1");
  await api.adjustItem("h/1", "i1", -1);
  await api.finishItem("h/1", "i/1");
  expect(calls).toEqual([
    ["POST", BASE, { name: "Reis", quantity: 1, place: "pantry" }],
    ["PATCH", `${BASE}/i%2F1`, { quantity: 2 }],
    ["DELETE", `${BASE}/i%3F1`],
    ["POST", `${BASE}/i1/adjust`, { delta: -1 }],
    ["POST", `${BASE}/i%2F1/use-up`],
  ]);
});
