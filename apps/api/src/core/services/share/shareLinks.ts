/**
 * `ShareLinks` (ADR 0023): the secret addresses that open one recipe or one note to anybody who has them, no account needed.
 * The core keeps the links; a module decides what a link shows and allows, and checks that the thing is its household's
 * before it creates one.
 *
 * - One link per thing. `create` is idempotent: a second member gets the link that is there, so ending it ends it for all.
 * - `resolve` answers every refusal with the same `NotFound`: a malformed or unknown token, one of another module, and a
 *   household that has the module switched off. It runs one indexed SELECT for a guess.
 * - The page is `<first WEB_ORIGIN>/shared/<module>/<token>`, the origin rule of the claim and feed links.
 */
import { type ModuleId, SHARE_TOKEN_PATTERN, SHARED_PATH_PREFIX, type ShareLink } from "@toon/shared";
import { and, eq } from "drizzle-orm";
import { Clock, Context, Effect, Layer } from "effect";
import { AppConfig } from "../../../config.ts";
import { Database } from "../../../db/database.ts";
import { shareLinks } from "../../../db/schema/core.ts";
import { type DatabaseError, NotFound } from "../../../lib/errors.ts";
import { toIso } from "../../../lib/http.ts";
import { generateOpaqueToken } from "../auth/tokens.ts";
import { HouseholdModules } from "../households/modules.ts";

/** One thing of a household: a recipe's or a note's id. */
export interface SharedThing {
  readonly moduleId: ModuleId;
  readonly householdId: string;
  readonly entityId: string;
}

export class ShareLinks extends Context.Service<
  ShareLinks,
  {
    readonly get: (thing: SharedThing) => Effect.Effect<ShareLink | null, DatabaseError>;
    readonly create: (thing: SharedThing) => Effect.Effect<ShareLink, DatabaseError>;
    /** The address stops working at once; nothing to end is fine. */
    readonly end: (thing: SharedThing) => Effect.Effect<void, DatabaseError>;
    /** The ids of everything the household shares in the module. */
    readonly sharedIds: (moduleId: ModuleId, householdId: string) => Effect.Effect<ReadonlySet<string>, DatabaseError>;
    readonly resolve: (moduleId: ModuleId, token: string) => Effect.Effect<SharedThing, NotFound | DatabaseError>;
  }
>()("toon/api/core/services/share/shareLinks/ShareLinks") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const database = yield* Database;
      const config = yield* AppConfig;
      const modules = yield* HouseholdModules;

      const rowOf = ({ moduleId, householdId, entityId }: SharedThing) =>
        and(
          eq(shareLinks.moduleId, moduleId),
          eq(shareLinks.entityId, entityId),
          eq(shareLinks.householdId, householdId),
        );

      const get = Effect.fn("ShareLinks.get")(function* (thing: SharedThing) {
        const [row] = yield* database.use((db) => db.select().from(shareLinks).where(rowOf(thing)).limit(1));
        if (row === undefined) return null;
        const origin = (config.webOrigins[0] ?? "").replace(/\/+$/, "");
        return {
          url: `${origin}${SHARED_PATH_PREFIX}/${thing.moduleId}/${row.token}`,
          createdAt: toIso(row.createdAt),
        };
      });

      const create = Effect.fn("ShareLinks.create")(function* (thing: SharedThing) {
        const createdAt = yield* Clock.currentTimeMillis;
        for (;;) {
          yield* database.use((db) =>
            db
              .insert(shareLinks)
              .values({ ...thing, token: generateOpaqueToken(), createdAt })
              .onConflictDoNothing({ target: [shareLinks.moduleId, shareLinks.entityId] }),
          );
          const link = yield* get(thing);
          // `null` only when somebody ended the link between the two statements.
          if (link !== null) return link;
        }
      });

      const end = Effect.fn("ShareLinks.end")(function* (thing: SharedThing) {
        yield* database.use((db) => db.delete(shareLinks).where(rowOf(thing)));
      });

      const sharedIds = Effect.fn("ShareLinks.sharedIds")(function* (moduleId: ModuleId, householdId: string) {
        const rows = yield* database.use((db) =>
          db
            .select({ entityId: shareLinks.entityId })
            .from(shareLinks)
            .where(and(eq(shareLinks.householdId, householdId), eq(shareLinks.moduleId, moduleId))),
        );
        return new Set(rows.map((row) => row.entityId));
      });

      const resolve = Effect.fn("ShareLinks.resolve")(function* (moduleId: ModuleId, token: string) {
        if (!SHARE_TOKEN_PATTERN.test(token)) return yield* new NotFound();
        const [row] = yield* database.use((db) =>
          db
            .select()
            .from(shareLinks)
            .where(and(eq(shareLinks.token, token), eq(shareLinks.moduleId, moduleId)))
            .limit(1),
        );
        if (row === undefined) return yield* new NotFound();
        const enabled = (yield* modules.enabledModulesFor([row.householdId])).get(row.householdId) ?? [];
        if (!enabled.includes(moduleId)) return yield* new NotFound();
        return { moduleId, householdId: row.householdId, entityId: row.entityId };
      });

      return ShareLinks.of({ get, create, end, sharedIds, resolve });
    }),
  );
}
