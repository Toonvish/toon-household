/** The notes module through the real app (ADR 0022): texts, lists, ticks, two people at once, and who may see them. */
import { beforeAll, describe, expect, test } from "bun:test";
import { NOTE_LIMITS, type Note, type NoteListResponse, NoteListResponseSchema, NoteSchema } from "@toon/shared";
import { getTableName } from "drizzle-orm";
import { db } from "../src/db/client.ts";
import { notesModule } from "../src/modules/notes/index.ts";
import { notesTables } from "../src/modules/notes/schema.ts";
import { runMigrations } from "./support/bridges/migrate.ts";
import { runTest } from "./support/effect.ts";
import { call, createPlainHousehold, createUser } from "./support/finance-harness.ts";
import { type ModuleSide, expectWire, moduleSide, refusal, sweepForeignIds } from "./support/module-harness.ts";

let side: ModuleSide;
const newList = (items: string[], title = "Packliste") =>
  side.ok<Note>(201, "POST", "/entries", { kind: "list", title, items });
const texts = (note: Note) => note.items.map((item) => `${item.done ? "x" : "-"} ${item.text}`);

beforeAll(async () => {
  await runMigrations(db);
  side = await moduleSide("notes", "nora");
});

describe("the module", () => {
  test("its tables are prefixed and it has no hooks", () => {
    expect(notesModule.id).toBe("notes");
    for (const table of Object.values(notesTables)) expect(getTableName(table)).toStartWith("notes_");
    for (const hook of ["onEnable", "onHouseholdCreated", "onMemberRemoving", "start", "uploadReferences"] as const) {
      expect(notesModule[hook]).toBeUndefined();
    }
  });

  test("no cookie 401, not a member 403, module off 404", async () => {
    const stranger = await createUser("fremd");
    const plain = await createPlainHousehold(stranger, "Ohne Notizen");
    const path = `/api/households/${side.householdId}/notes/entries`;
    expect((await call(path)).status).toBe(401);
    expect((await call(path, { cookie: stranger.cookie })).status).toBe(403);
    expect(await refusal(await call(`/api/households/${plain}/notes/entries`, { cookie: stranger.cookie }))).toEqual([
      404,
      "module_disabled",
    ]);
  });
});

describe("texts", () => {
  test("create, change, pin, archive, delete; only a change of the content moves updatedAt", async () => {
    const note = await side.ok<Note>(201, "POST", "/entries", { kind: "text", title: "Wo ist was?", body: "Keller\n" });
    expectWire(NoteSchema, note);
    expect(note).toMatchObject({ kind: "text", body: "Keller\n", items: [], pinned: false, archived: false });

    const path = `/entries/${note.id}`;
    const pinned = await side.ok<Note>(200, "PATCH", path, { pinned: true });
    const archived = await side.ok<Note>(200, "PATCH", path, { archived: true });
    expect([pinned.updatedAt, archived.updatedAt]).toEqual([note.updatedAt, note.updatedAt]);
    expect(archived).toMatchObject({ pinned: true, archived: true });

    const changed = await side.ok<Note>(200, "PATCH", path, { body: "Flur" });
    expect(changed.body).toBe("Flur");
    expect(changed.updatedAt > note.updatedAt).toBe(true);

    await side.ok(204, "DELETE", path);
    expect(await refusal(await side.send("GET", path))).toEqual([404, "not_found"]);
    expect(await refusal(await side.send("DELETE", path))).toEqual([404, "not_found"]);
  });

  test("a text has no entries", async () => {
    const note = await side.ok<Note>(201, "POST", "/entries", { kind: "text", title: "Text", items: ["a"] });
    expect(note.items).toEqual([]);
    const path = `/entries/${note.id}`;
    expect(await refusal(await side.send("POST", `${path}/items`, { items: ["a"] }))).toEqual([
      409,
      "notes_not_a_list",
    ]);
    expect(await refusal(await side.send("POST", `${path}/uncheck`))).toEqual([409, "notes_not_a_list"]);
  });
});

describe("lists", () => {
  test("add at the end, tick without a new version, take all ticks away", async () => {
    const list = await newList(["Skihelme", "Skipässe"]);
    expectWire(NoteSchema, list);
    const path = `/entries/${list.id}`;
    const longer = await side.ok<Note>(200, "POST", `${path}/items`, { items: ["Spiele", "Tee"] });
    expect(texts(longer)).toEqual(["- Skihelme", "- Skipässe", "- Spiele", "- Tee"]);

    const ticked = await side.ok<Note>(200, "PATCH", `${path}/items/${longer.items[1]!.id}`, { done: true });
    expect(texts(ticked)).toEqual(["- Skihelme", "x Skipässe", "- Spiele", "- Tee"]);
    expect(ticked.updatedAt).toBe(longer.updatedAt);
    expect(texts(await side.ok<Note>(200, "POST", `${path}/uncheck`))).toEqual([
      "- Skihelme",
      "- Skipässe",
      "- Spiele",
      "- Tee",
    ]);
  });

  test("editing keeps the ticks of entries that stay, in the new order", async () => {
    const list = await newList(["a", "b", "c"]);
    const [a, b, c] = list.items;
    await side.ok(200, "PATCH", `/entries/${list.id}/items/${c!.id}`, { done: true });
    const edited = await side.ok<Note>(200, "PATCH", `/entries/${list.id}`, {
      items: [{ id: c!.id, text: "C" }, { text: "neu" }, { id: a!.id, text: "a" }],
    });
    expect(texts(edited)).toEqual(["x C", "- neu", "- a"]);
    expect(edited.items[0]!.id).toBe(c!.id);
    expect(edited.items.map(({ id }) => id)).not.toContain(b!.id);
  });

  test("an entry id of another list is a new entry and leaves that list alone", async () => {
    const [mine, theirs] = [await newList(["a"]), await newList(["b"])];
    const edited = await side.ok<Note>(200, "PATCH", `/entries/${mine.id}`, {
      items: [{ id: theirs.items[0]!.id, text: "geklaut" }],
    });
    expect(edited.items[0]!.id).not.toBe(theirs.items[0]!.id);
    const { items } = await side.ok<NoteListResponse>(200, "GET", "/entries");
    expect(texts(items.find(({ id }) => id === theirs.id)!)).toEqual(["- b"]);
    const path = `/entries/${mine.id}/items/${theirs.items[0]!.id}`;
    expect(await refusal(await side.send("PATCH", path, { done: true }))).toEqual([404, "not_found"]);
  });

  test("a list takes 200 entries and no more", async () => {
    const list = await newList(Array.from({ length: NOTE_LIMITS.itemsMax - 1 }, (_, index) => `${index}`));
    const path = `/entries/${list.id}/items`;
    expect(await refusal(await side.send("POST", path, { items: ["a", "b"] }))).toEqual([409, "notes_list_full"]);
    expect((await side.ok<Note>(200, "POST", path, { items: ["a"] })).items).toHaveLength(NOTE_LIMITS.itemsMax);
  });
});

test("two editors: the second save on an old version is refused, without the version it counts", async () => {
  const note = await side.ok<Note>(201, "POST", "/entries", { kind: "text", title: "Alt" });
  const path = `/entries/${note.id}`;
  const expected = { expectedUpdatedAt: note.updatedAt };
  await side.ok(200, "PATCH", path, { title: "Erste", ...expected });
  expect(await refusal(await side.send("PATCH", path, { title: "Zweite", ...expected }))).toEqual([
    409,
    "notes_changed",
  ]);
  expect((await side.ok<Note>(200, "PATCH", path, { title: "Zweite" })).title).toBe("Zweite");
});

test("no route reaches another household's notes", async () => {
  const other = await moduleSide("notes", "olga");
  const note = await other.ok<Note>(201, "POST", "/entries", { kind: "list", title: "Geheim", items: ["a"] });
  const probed = await sweepForeignIds(
    "notes",
    side,
    { noteId: note.id, itemId: note.items[0]!.id },
    {
      "PATCH /entries/:noteId": { title: "x" },
      "POST /entries/:noteId/items": { items: ["x"] },
      "PATCH /entries/:noteId/items/:itemId": { done: true },
    },
  );
  // Three of them are the share link's: get, create, end.
  expect(probed).toBe(8);
  const list = await other.ok<NoteListResponse>(200, "GET", "/entries");
  expectWire(NoteListResponseSchema, list);
  expect(list.items).toEqual([note]);
});

test("the demo data is written once", async () => {
  const demo = await moduleSide("notes", "dana");
  const context = { householdId: demo.householdId, userId: demo.owner.id, demoPassword: "demo1234" };
  await runTest(notesModule.seedDemo!(context));
  await runTest(notesModule.seedDemo!(context));
  expect((await demo.ok<NoteListResponse>(200, "GET", "/entries")).items).toHaveLength(4);
});
