/** The notes client against a stubbed `fetch`: method, path, body, and an id that stays inside one path segment. */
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

const BASE = "/api/households/h%2F1/notes/entries";

test("notes and their entries", async () => {
  await api.createNote("h/1", { kind: "list", title: "a", items: ["b"] });
  await api.updateNote("h/1", "n/1", { pinned: true });
  await api.deleteNote("h/1", "n?1");
  await api.addNoteItems("h/1", "n1", ["b"]);
  await api.setNoteItemDone("h/1", "n1", "i/1", true);
  await api.uncheckNote("h/1", "n1");
  expect(calls).toEqual([
    ["POST", BASE, { kind: "list", title: "a", items: ["b"] }],
    ["PATCH", `${BASE}/n%2F1`, { pinned: true }],
    ["DELETE", `${BASE}/n%3F1`],
    ["POST", `${BASE}/n1/items`, { items: ["b"] }],
    ["PATCH", `${BASE}/n1/items/i%2F1`, { done: true }],
    ["POST", `${BASE}/n1/uncheck`],
  ]);
});
