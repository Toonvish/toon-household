/**
 * Share links through the real app (ADR 0023): who makes and ends one, what a visitor without a session gets to see and to
 * change, and that every refusal looks the same.
 */
import { afterEach, beforeAll, describe, expect, test } from "bun:test";
import {
  type Note,
  NoteSchema,
  type ShareLinkResponse,
  ShareLinkResponseSchema,
  type SharedNote,
  SharedNoteSchema,
  type SharedRecipeResponse,
  SharedRecipeResponseSchema,
} from "@toon/shared";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { RateLimiter } from "../src/core/services/auth/rateLimit.ts";
import { setVerifiedEmailRequired } from "../src/core/services/auth/verifiedEmail.ts";
import { db } from "../src/db/client.ts";
import { shareLinks, users } from "../src/db/schema.ts";
import { env } from "../src/env.ts";
import { SHARED_NOTE_WRITE_RULE } from "../src/modules/notes/routes/share.ts";
import { runMigrations } from "./support/bridges/migrate.ts";
import { runTest } from "./support/effect.ts";
import { addMember, body, call, createUser } from "./support/finance-harness.ts";
import { type ModuleSide, expectWire, moduleSide, pngForm, refusal } from "./support/module-harness.ts";

let side: ModuleSide;
const NOT_FOUND = [404, "not_found"] as [number, string];

/** A path of the household's, as the owner. */
const own = (method: string, path: string, payload?: unknown, cookie = side.owner.cookie) =>
  call(`/api/households/${side.householdId}${path}`, { method, cookie, body: payload });

async function share(path: string): Promise<{ url: string; token: string }> {
  const response = await own("POST", `${path}/share`);
  expect(response.status).toBe(200);
  const answer = await body<ShareLinkResponse>(response);
  expectWire(ShareLinkResponseSchema, answer);
  return { url: answer.share!.url, token: answer.share!.url.split("/").at(-1)! };
}

async function newRecipe(): Promise<{ id: string; path: string }> {
  const tag = await body<{ tag: { id: string } }>(
    await own("POST", "/recipe/tags", { name: `Geheimtag ${crypto.randomUUID().slice(0, 6)}` }),
  );
  const response = await own("POST", "/recipe/recipes", {
    title: "Linsensuppe",
    description: "Wärmt durch.",
    sourceUrl: "https://example.org/suppe",
    servingsAmount: 4,
    servingsUnit: "Portionen",
    totalMinutes: 40,
    rating: 2,
    notes: "Tante Erna mag sie nicht",
    tagIds: [tag.tag.id],
    ingredients: [{ name: "Linsen", quantity: 200, unit: "g" }],
    steps: [{ text: "Kochen." }, { text: "Essen." }],
  });
  expect(response.status).toBe(201);
  const { id } = (await body<{ recipe: { id: string } }>(response)).recipe;
  return { id, path: `/recipe/recipes/${id}` };
}

async function newList(items = ["Skihelme", "Skipässe"]): Promise<{ note: Note; path: string; token: string }> {
  const note = await side.ok<Note>(201, "POST", "/entries", { kind: "list", title: "Packliste", items });
  const path = `/notes/entries/${note.id}`;
  return { note, path, token: (await share(path)).token };
}

/** Somebody with the link and nothing else. */
const visitor = (method: string, path: string, payload?: unknown) => call(path, { method, body: payload });

beforeAll(async () => {
  await runMigrations(db);
  side = await moduleSide("notes", "selma");
});

afterEach(() => setVerifiedEmailRequired(null));

describe("making and ending a link", () => {
  test("none at first, then one address that stays the same for every member, then none again", async () => {
    const { path } = await newRecipe();
    expect(await body<ShareLinkResponse>(await own("GET", `${path}/share`))).toEqual({ share: null });

    const first = await share(path);
    expect(first.url).toBe(`${env.webOrigins[0]}/shared/recipe/${first.token}`);
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const member = await createUser("mitglied");
    await addMember(side.owner, side.householdId, member);
    const seen = await body<ShareLinkResponse>(await own("GET", `${path}/share`, undefined, member.cookie));
    const again = await body<ShareLinkResponse>(await own("POST", `${path}/share`, undefined, member.cookie));
    expect([seen.share?.url, again.share?.url]).toEqual([first.url, first.url]);

    expect((await own("DELETE", `${path}/share`, undefined, member.cookie)).status).toBe(204);
    expect((await own("DELETE", `${path}/share`)).status).toBe(204);
    expect(await refusal(await visitor("GET", `/api/recipe/shared/${first.token}`))).toEqual(NOT_FOUND);
    expect((await share(path)).token).not.toBe(first.token);
  });

  test("ten requests at once make one link", async () => {
    const { path } = await newRecipe();
    const urls = await Promise.all(Array.from({ length: 10 }, async () => (await share(path)).url));
    expect(new Set(urls).size).toBe(1);
  });

  test("no session 401, a stranger 403, an unconfirmed account reads only", async () => {
    const { path } = await newRecipe();
    const url = `/api/households/${side.householdId}${path}/share`;
    expect((await call(url, { method: "POST" })).status).toBe(401);
    const stranger = await createUser("fremd");
    expect((await call(url, { method: "POST", cookie: stranger.cookie })).status).toBe(403);

    const unconfirmed = await createUser("neu");
    await addMember(side.owner, side.householdId, unconfirmed);
    await db.update(users).set({ emailVerified: false, emailVerifiedAt: null }).where(eq(users.id, unconfirmed.id));
    setVerifiedEmailRequired(true);
    for (const method of ["POST", "DELETE"]) {
      const answer = await call(url, { method, cookie: unconfirmed.cookie });
      expect(await refusal(answer)).toEqual([403, "email_unverified"]);
    }
  });

  test("the link goes with the recipe, the note and the household", async () => {
    const recipe = await newRecipe();
    const { path, token } = await newList();
    const recipeToken = (await share(recipe.path)).token;
    expect((await own("DELETE", recipe.path)).status).toBe(204);
    expect((await own("DELETE", path)).status).toBe(204);
    expect(await refusal(await visitor("GET", `/api/recipe/shared/${recipeToken}`))).toEqual(NOT_FOUND);
    expect(await refusal(await visitor("GET", `/api/notes/shared/${token}`))).toEqual(NOT_FOUND);

    const other = await moduleSide("notes", "weg");
    const note = await other.ok<Note>(201, "POST", "/entries", { kind: "text", title: "Bald weg" });
    await other.ok(200, "POST", `/entries/${note.id}/share`);
    const left = () => db.select().from(shareLinks).where(eq(shareLinks.householdId, other.householdId));
    expect(await left()).toHaveLength(1);
    const deleted = await call(`/api/households/${other.householdId}`, {
      method: "DELETE",
      cookie: other.owner.cookie,
    });
    expect(deleted.status).toBe(204);
    expect(await left()).toHaveLength(0);
  });
});

describe("a recipe behind a link", () => {
  test("shows what one cooks from, and nothing of the household", async () => {
    const { id, path } = await newRecipe();
    const { token } = await share(path);
    const response = await visitor("GET", `/api/recipe/shared/${token}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(response.headers.get("set-cookie")).toBeNull();
    const answer = await body<SharedRecipeResponse>(response);
    expectWire(SharedRecipeResponseSchema, answer);
    expect(answer.recipe).toMatchObject({
      title: "Linsensuppe",
      description: "Wärmt durch.",
      sourceUrl: "https://example.org/suppe",
      servingsAmount: 4,
      totalMinutes: 40,
      course: null,
    });
    expect(answer.recipe.ingredients.map(({ name }) => name)).toEqual(["Linsen"]);
    expect(answer.recipe.steps.map(({ text }) => text)).toEqual(["Kochen.", "Essen."]);
    const text = JSON.stringify(answer);
    for (const secret of ["Erna", "Geheimtag", "rating", "selma", side.householdId, side.owner.id, id]) {
      expect(text, secret).not.toContain(secret);
    }
  });

  test("the photo loads without a session", async () => {
    const { path } = await newRecipe();
    const { app } = await import("../src/index.ts");
    const uploaded = await app.request(`/api/households/${side.householdId}${path}/image`, {
      method: "POST",
      headers: { Cookie: side.owner.cookie },
      body: pngForm(),
    });
    expect(uploaded.status).toBe(200);
    const { recipe } = await body<SharedRecipeResponse>(
      await visitor("GET", `/api/recipe/shared/${(await share(path)).token}`),
    );
    const photo = await visitor("GET", recipe.imageUrl!);
    expect([photo.status, photo.headers.get("content-type")]).toEqual([200, "image/png"]);
  });

  test("a visitor can only read it", async () => {
    const { path } = await newRecipe();
    const { token } = await share(path);
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
      expect(await refusal(await visitor(method, `/api/recipe/shared/${token}`, {}))).toEqual(NOT_FOUND);
    }
  });
});

describe("a note behind a link", () => {
  test("anybody ticks, adds, edits and unticks; the household sees it, and that it is shared", async () => {
    const { note, token } = await newList();
    const url = `/api/notes/shared/${token}`;
    const get = async () => body<SharedNote>(await visitor("GET", url));
    const seen = await get();
    expectWire(SharedNoteSchema, seen);
    expect(Object.keys(seen).sort()).toEqual(["body", "items", "kind", "title", "updatedAt"]);

    const send = async (method: string, path: string, payload?: unknown) => {
      const response = await visitor(method, `${url}${path}`, payload);
      expect(`${method} ${path} ${response.status}`).toBe(`${method} ${path} 200`);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      return body<SharedNote>(response);
    };
    await send("PATCH", `/items/${seen.items[0]!.id}`, { done: true });
    const longer = await send("POST", "/items", { items: ["Tee"] });
    expect(longer.items.map(({ text, done }) => [text, done])).toEqual([
      ["Skihelme", true],
      ["Skipässe", false],
      ["Tee", false],
    ]);
    const edited = await send("PATCH", "", {
      title: "Für die Berge",
      items: [
        { id: longer.items[2]!.id, text: "Tee, schwarz" },
        { id: longer.items[0]!.id, text: "Skihelme" },
      ],
      expectedUpdatedAt: longer.updatedAt,
    });
    expect(edited.items.map(({ text, done }) => [text, done])).toEqual([
      ["Tee, schwarz", false],
      ["Skihelme", true],
    ]);
    expect((await send("POST", "/uncheck")).items.some(({ done }) => done)).toBe(false);

    const { items } = await side.ok<{ items: Note[] }>(200, "GET", "/entries");
    const mine = items.find(({ id }) => id === note.id)!;
    expectWire(NoteSchema, mine);
    expect(mine).toMatchObject({ title: "Für die Berge", shared: true });
    expect(items.filter(({ id }) => id !== note.id).every(({ title }) => title !== "Für die Berge")).toBe(true);
  });

  test("two people at once: the second save on an old version is refused", async () => {
    const { note, path, token } = await newList();
    expect((await own("PATCH", path, { title: "Von uns" })).status).toBe(200);
    const late = { title: "Von außen", expectedUpdatedAt: note.updatedAt };
    expect(await refusal(await visitor("PATCH", `/api/notes/shared/${token}`, late))).toEqual([409, "notes_changed"]);
  });

  test("pinning, archiving, deleting and sharing stay with the household", async () => {
    const { note, token } = await newList();
    const url = `/api/notes/shared/${token}`;
    expect((await visitor("PATCH", url, { title: "neu", pinned: true, archived: true })).status).toBe(200);
    expect(await refusal(await visitor("DELETE", url))).toEqual(NOT_FOUND);
    expect(await refusal(await visitor("DELETE", `${url}/share`))).toEqual(NOT_FOUND);
    const { items } = await side.ok<{ items: Note[] }>(200, "GET", "/entries");
    expect(items.find(({ id }) => id === note.id)).toMatchObject({ title: "neu", pinned: false, archived: false });
  });

  test("a link reaches its own note only", async () => {
    const [mine, other] = [await newList(["a"]), await newList(["b"])];
    const answer = await visitor("PATCH", `/api/notes/shared/${mine.token}/items/${other.note.items[0]!.id}`, {
      done: true,
    });
    expect(await refusal(answer)).toEqual(NOT_FOUND);
  });

  test("the limits of a note hold for a visitor, and what breaks a rule is a 422", async () => {
    const { token } = await newList();
    const url = `/api/notes/shared/${token}`;
    expect((await visitor("PATCH", url, { title: " " })).status).toBe(422);
    expect((await visitor("POST", `${url}/items`, { items: ["x".repeat(5000)] })).status).toBe(422);
    const many = { items: Array.from({ length: 199 }, () => "x") };
    expect(await refusal(await visitor("POST", `${url}/items`, many))).toEqual([409, "notes_list_full"]);
  });
});

describe("refusals", () => {
  test("a wrong, foreign or malformed token and a switched-off module answer the same", async () => {
    const { token } = await newList();
    const url = `/api/notes/shared/${token}`;
    const answers: string[] = [];
    const ask = async (path: string, method = "GET") => {
      const response = await visitor(method, path, method === "GET" ? undefined : { items: ["x"] });
      answers.push(`${response.status} ${await response.text()}`);
    };
    await ask(`/api/recipe/shared/${token}`);
    await ask(`/api/notes/shared/${"A".repeat(43)}`);
    await ask(`/api/notes/shared/${"A".repeat(43)}/items`, "POST");
    await ask("/api/notes/shared/kurz");
    await ask(`/api/notes/shared/${encodeURIComponent("' OR 1=1 --")}`);

    const module = `/api/households/${side.householdId}/modules/notes`;
    expect((await call(module, { method: "DELETE", cookie: side.owner.cookie })).ok).toBe(true);
    await ask(url);
    await ask(`${url}/items`, "POST");
    expect((await call(module, { method: "POST", cookie: side.owner.cookie })).status).toBe(200);
    expect((await visitor("GET", url)).status).toBe(200);

    expect(new Set(answers).size).toBe(1);
    expect(answers[0]).toStartWith("404 ");
  });

  test("changes from one address are limited per link, reading is not", async () => {
    const { note, token } = await newList();
    const url = `/api/notes/shared/${token}`;
    // The in-memory app has no socket, so the address is "unknown".
    const attempt = RateLimiter.use((limiter) =>
      limiter.check(`shared-note:${note.id}:unknown`, SHARED_NOTE_WRITE_RULE),
    );
    await runTest(Effect.repeat(attempt, { times: SHARED_NOTE_WRITE_RULE.limit - 1 }));
    const refused = await visitor("POST", `${url}/items`, { items: ["zu viel"] });
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await refusal(refused)).toEqual([429, "rate_limited"]);
    expect((await visitor("GET", url)).status).toBe(200);
    expect((await newList()).token).not.toBe(token);
  });
});
