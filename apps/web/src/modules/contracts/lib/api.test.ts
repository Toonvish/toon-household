/** The contracts client against a stubbed `fetch`: method, path, body, and an id that stays inside one path segment. */
import { afterEach, beforeEach, expect, test } from "bun:test";
import type { CreateContractRequest } from "@toon/shared";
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

const BASE = "/api/households/h%2F1/contracts";

test("contracts, devices and maintenance", async () => {
  const contract = { name: "Strom" } as CreateContractRequest;
  await api.createContract("h/1", contract);
  await api.updateContract("h/1", "c/1", { endsOn: null });
  await api.deleteContract("h/1", "c/1");
  await api.createDevice("h/1", { name: "Auto", category: "other" });
  await api.updateDevice("h/1", "../d", { location: "Hof" });
  await api.deleteDevice("h/1", "d?1");
  const job = { title: "TÜV", intervalMonths: 24, nextDueOn: "2027-05-01" };
  await api.addMaintenance("h/1", "d1", job);
  await api.updateMaintenance("h/1", "d1", "m/1", { title: "HU" });
  await api.deleteMaintenance("h/1", "d1", "m/1");
  expect(calls).toEqual([
    ["POST", `${BASE}/contracts`, contract],
    ["PATCH", `${BASE}/contracts/c%2F1`, { endsOn: null }],
    ["DELETE", `${BASE}/contracts/c%2F1`],
    ["POST", `${BASE}/devices`, { name: "Auto", category: "other" }],
    ["PATCH", `${BASE}/devices/..%2Fd`, { location: "Hof" }],
    ["DELETE", `${BASE}/devices/d%3F1`],
    ["POST", `${BASE}/devices/d1/maintenance`, job],
    ["PATCH", `${BASE}/devices/d1/maintenance/m%2F1`, { title: "HU" }],
    ["DELETE", `${BASE}/devices/d1/maintenance/m%2F1`],
  ]);
});

test("photos go to their owner", async () => {
  const file = new File(["x"], "a.png", { type: "image/png" });
  await api.addPhoto("h/1", { contractId: "c1" }, file);
  await api.addPhoto("h/1", { deviceId: "d1" }, file);
  await api.deletePhoto("h/1", { contractId: "c1" }, "p/1");
  await api.deletePhoto("h/1", { deviceId: "d1" }, "p1");
  expect(calls).toEqual([
    ["POST", `${BASE}/contracts/c1/photos`],
    ["POST", `${BASE}/devices/d1/photos`],
    ["DELETE", `${BASE}/contracts/c1/photos/p%2F1`],
    ["DELETE", `${BASE}/devices/d1/photos/p1`],
  ]);
});
