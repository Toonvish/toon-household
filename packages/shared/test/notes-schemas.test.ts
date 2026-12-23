/** The notes module's wire contract (ADR 0022); `schema-golden-coverage.test.ts` wants a row here for every schema. */
import { describe, expect, test } from "bun:test";
import {
  AddNoteItemsRequestSchema,
  CreateNoteRequestSchema,
  NOTE_LIMITS,
  NoteItemSchema,
  NoteKindSchema,
  NoteListResponseSchema,
  NoteSchema,
  SharedNoteSchema,
  UpdateNoteItemRequestSchema,
  UpdateNoteRequestSchema,
  UpdateSharedNoteRequestSchema,
} from "../src/index.ts";
import { testSchemaCases } from "./support/cases.ts";
import { parse } from "./support/schema.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const ISO = "2026-12-23T10:00:00.000Z";
const item = { id: ID, text: "Skipässe", done: false };
const note = {
  id: ID,
  kind: "list",
  title: "Packliste",
  body: "",
  items: [item],
  pinned: true,
  archived: false,
  shared: false,
  createdAt: ISO,
  updatedAt: ISO,
};
const tooMany = Array.from({ length: NOTE_LIMITS.itemsMax + 1 }, () => "x");

const CASES = {
  NoteKindSchema: { schema: NoteKindSchema, ok: ["text", "list"], bad: ["todo", null] },
  NoteItemSchema: { schema: NoteItemSchema, ok: [item], bad: [{ ...item, done: 1 }] },
  NoteSchema: {
    schema: NoteSchema,
    ok: [note, { ...note, kind: "text", items: [] }],
    bad: [{ ...note, pinned: null }],
  },
  SharedNoteSchema: {
    schema: SharedNoteSchema,
    ok: [{ kind: "list", title: "Packliste", body: "", items: [item], updatedAt: ISO }],
    bad: [{ kind: "list", title: "Packliste", body: "", updatedAt: ISO }],
  },
  NoteListResponseSchema: { schema: NoteListResponseSchema, ok: [{ items: [note] }], bad: [[note], { items: null }] },
  CreateNoteRequestSchema: {
    schema: CreateNoteRequestSchema,
    ok: [
      { kind: "text", title: "Wo ist was?" },
      { kind: "text", title: "a", body: "x".repeat(NOTE_LIMITS.bodyMax) },
      { kind: "list", title: "a", items: [], pinned: true },
    ],
    bad: [
      { kind: "text", title: " " },
      { title: "a" },
      { kind: "text", title: "a", body: "x".repeat(NOTE_LIMITS.bodyMax + 1) },
      { kind: "list", title: "a", items: [" "] },
      { kind: "list", title: "a", items: tooMany },
    ],
  },
  UpdateNoteRequestSchema: {
    schema: UpdateNoteRequestSchema,
    ok: [{}, { items: [{ id: ID, text: "a" }, { text: "b" }] }, { archived: true, expectedUpdatedAt: ISO }],
    bad: [{ items: ["a"] }, { items: [{ id: "1", text: "a" }] }, { expectedUpdatedAt: "now" }, { title: "" }],
  },
  UpdateSharedNoteRequestSchema: {
    schema: UpdateSharedNoteRequestSchema,
    ok: [{}, { items: [{ id: ID, text: "a" }, { text: "b" }], expectedUpdatedAt: ISO }],
    bad: [{ items: ["a"] }, { title: "" }],
  },
  AddNoteItemsRequestSchema: {
    schema: AddNoteItemsRequestSchema,
    ok: [{ items: ["Leiter"] }],
    bad: [{ items: [] }, { items: tooMany }, { items: ["x".repeat(NOTE_LIMITS.itemMax + 1)] }, {}],
  },
  UpdateNoteItemRequestSchema: {
    schema: UpdateNoteItemRequestSchema,
    ok: [{ done: true }],
    bad: [{}, { done: "yes" }],
  },
};

describe("notes schemas", () => {
  testSchemaCases(CASES);

  test("a share link cannot pin or archive: the fields are not taken over", () => {
    expect(parse(UpdateSharedNoteRequestSchema, { title: "a", pinned: true, archived: true })).toEqual({ title: "a" });
  });

  test("titles and entries are trimmed, a text is stored as typed", () => {
    expect(parse(CreateNoteRequestSchema, { kind: "list", title: " Liste ", items: [" a "], body: " x\n" })).toEqual({
      kind: "list",
      title: "Liste",
      items: ["a"],
      body: " x\n",
    });
  });
});
