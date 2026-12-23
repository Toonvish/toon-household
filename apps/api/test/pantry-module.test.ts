/** The pantry module through the real app (ADR 0022): stock, steps, what is used up, and who may see it. */
import { beforeAll, describe, expect, test } from "bun:test";
import {
  type PantryItem,
  type PantryItemChangeResponse,
  PantryItemChangeResponseSchema,
  type PantryItemListResponse,
  PantryItemListResponseSchema,
  PantryItemSchema,
} from "@toon/shared";
import { getTableName } from "drizzle-orm";
import { db } from "../src/db/client.ts";
import { pantryModule } from "../src/modules/pantry/index.ts";
import { pantryTables } from "../src/modules/pantry/schema.ts";
import { runMigrations } from "./support/bridges/migrate.ts";
import { runTest } from "./support/effect.ts";
import { call, createPlainHousehold, createUser } from "./support/finance-harness.ts";
import { type ModuleSide, expectWire, issues, moduleSide, refusal, sweepForeignIds } from "./support/module-harness.ts";

let side: ModuleSide;
const add = (patch: Record<string, unknown> = {}) =>
  side.ok<PantryItem>(201, "POST", "/items", { name: "Erbsen", quantity: 2, place: "freezer", ...patch });
const list = async () => (await side.ok<PantryItemListResponse>(200, "GET", "/items")).items;
const find = async (id: string) => (await list()).find((item) => item.id === id);
const step = async (id: string, delta: number) =>
  (await side.ok<PantryItemChangeResponse>(200, "POST", `/items/${id}/adjust`, { delta })).item;

beforeAll(async () => {
  await runMigrations(db);
  side = await moduleSide("pantry", "paula");
});

describe("the module", () => {
  test("its tables are prefixed and it has no hooks", () => {
    expect(pantryModule.id).toBe("pantry");
    for (const table of Object.values(pantryTables)) expect(getTableName(table)).toStartWith("pantry_");
    for (const hook of ["onEnable", "onHouseholdCreated", "onMemberRemoving", "start", "uploadReferences"] as const) {
      expect(pantryModule[hook]).toBeUndefined();
    }
  });

  test("no cookie 401, not a member 403, module off 404", async () => {
    const stranger = await createUser("fremd");
    const plain = await createPlainHousehold(stranger, "Ohne Vorrat");
    const path = `/api/households/${side.householdId}/pantry/items`;
    expect((await call(path)).status).toBe(401);
    expect((await call(path, { cookie: stranger.cookie })).status).toBe(403);
    expect(await refusal(await call(`/api/households/${plain}/pantry/items`, { cookie: stranger.cookie }))).toEqual([
      404,
      "module_disabled",
    ]);
  });
});

test("create, change, delete; empty texts are null and quantities keep three decimals", async () => {
  const item = await add({ quantity: 1.23456, unit: "", bestBefore: "2027-08-20", note: "  offen " });
  expectWire(PantryItemSchema, item);
  expect(item).toMatchObject({ quantity: 1.235, unit: null, note: "offen", storedOn: null, minQuantity: null });
  const changed = await side.ok<PantryItem>(200, "PATCH", `/items/${item.id}`, { place: "cellar", bestBefore: null });
  expect(changed).toMatchObject({ place: "cellar", bestBefore: null, quantity: 1.235, note: "offen" });
  await side.ok(204, "DELETE", `/items/${item.id}`);
  expect(await refusal(await side.send("DELETE", `/items/${item.id}`))).toEqual([404, "not_found"]);
});

describe("nothing there and no wish is no entry", () => {
  test("on create, on a changed quantity and on a withdrawn wish", async () => {
    const refused = [["quantity", "server.pantry.quantityRequired"]] as Array<[string, string]>;
    expect(await issues(await side.send("POST", "/items", { name: "x", quantity: 0, place: "pantry" }))).toEqual(
      refused,
    );
    const item = await add();
    expect(await issues(await side.send("PATCH", `/items/${item.id}`, { quantity: 0 }))).toEqual(refused);
    const wish = await add({ quantity: 0, minQuantity: 2 });
    expect(await issues(await side.send("PATCH", `/items/${wish.id}`, { minQuantity: null }))).toEqual(refused);
    expect(
      (await side.ok<PantryItem>(200, "PATCH", `/items/${item.id}`, { quantity: 0, minQuantity: 1 })).quantity,
    ).toBe(0);
  });
});

describe("steps", () => {
  test("up and down; the last one takes the entry with it", async () => {
    const { id } = await add();
    expect((await step(id, 1))?.quantity).toBe(3);
    expect((await step(id, -2.5))?.quantity).toBe(0.5);
    const gone = await side.ok<PantryItemChangeResponse>(200, "POST", `/items/${id}/adjust`, { delta: -1 });
    expectWire(PantryItemChangeResponseSchema, gone);
    expect(gone.item).toBeNull();
    expect(await find(id)).toBeUndefined();
    expect(await refusal(await side.send("POST", `/items/${id}/adjust`, { delta: 1 }))).toEqual([404, "not_found"]);
  });

  test("what should always be there stays with 0 and without its dates", async () => {
    const { id } = await add({ minQuantity: 2, bestBefore: "2027-01-01", storedOn: "2026-12-01" });
    const used = await side.ok<PantryItemChangeResponse>(200, "POST", `/items/${id}/use-up`);
    expect(used.item).toMatchObject({ quantity: 0, minQuantity: 2, bestBefore: null, storedOn: null });
    expect((await step(id, 2))?.quantity).toBe(2);
  });

  test("use-up without a wish deletes", async () => {
    const { id } = await add({ quantity: 7 });
    expect((await side.ok<PantryItemChangeResponse>(200, "POST", `/items/${id}/use-up`)).item).toBeNull();
    expect(await find(id)).toBeUndefined();
  });

  test("two phones at once: every step counts", async () => {
    const { id } = await add({ quantity: 10 });
    await Promise.all(Array.from({ length: 8 }, () => step(id, -1)));
    expect((await find(id))?.quantity).toBe(2);
  });
});

test("no route reaches another household's stock", async () => {
  const other = await moduleSide("pantry", "oskar");
  const item = await other.ok<PantryItem>(201, "POST", "/items", { name: "Wein", quantity: 6, place: "cellar" });
  const probed = await sweepForeignIds(
    "pantry",
    side,
    { itemId: item.id },
    { "PATCH /items/:itemId": { name: "x" }, "POST /items/:itemId/adjust": { delta: -1 } },
  );
  expect(probed).toBe(4);
  const stock = await other.ok<PantryItemListResponse>(200, "GET", "/items");
  expectWire(PantryItemListResponseSchema, stock);
  expect(stock.items).toEqual([item]);
});

test("the demo data is written once", async () => {
  const demo = await moduleSide("pantry", "doris");
  const context = { householdId: demo.householdId, userId: demo.owner.id, demoPassword: "demo1234" };
  await runTest(pantryModule.seedDemo!(context));
  await runTest(pantryModule.seedDemo!(context));
  expect((await demo.ok<PantryItemListResponse>(200, "GET", "/items")).items).toHaveLength(9);
});
