/**
 * `Contracts`: the contracts of a household and the module's one read. Every by-id lookup filters by the household (D8).
 * Deadlines and costs are not computed here: they depend on today, which is the client's (`contractTerm` in `@toon/shared`).
 */
import type { Contract, ContractOverviewResponse, CreateContractRequest, UpdateContractRequest } from "@toon/shared";
import { and, asc, eq } from "drizzle-orm";
import { Clock, Context, Effect, Layer } from "effect";
import { Database } from "../../../db/database.ts";
import { type DatabaseError, NotFound } from "../../../lib/errors.ts";
import { contractsContracts, contractsDevices, contractsMaintenance, contractsPhotos } from "../schema.ts";
import { textOrNull, toContractDto, toDeviceDto } from "./mappers.ts";

export class Contracts extends Context.Service<
  Contracts,
  {
    readonly overview: (householdId: string) => Effect.Effect<ContractOverviewResponse, DatabaseError>;
    readonly create: (householdId: string, input: CreateContractRequest) => Effect.Effect<Contract, DatabaseError>;
    readonly update: (
      householdId: string,
      contractId: string,
      input: UpdateContractRequest,
    ) => Effect.Effect<Contract, NotFound | DatabaseError>;
    readonly remove: (householdId: string, contractId: string) => Effect.Effect<void, NotFound | DatabaseError>;
  }
>()("toon/api/modules/contracts/services/contracts.service/Contracts") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const database = yield* Database;

      const overview = Effect.fn("Contracts.overview")(function* (householdId: string) {
        const contracts = yield* database.use((db) =>
          db
            .select()
            .from(contractsContracts)
            .where(eq(contractsContracts.householdId, householdId))
            .orderBy(asc(contractsContracts.name), asc(contractsContracts.id)),
        );
        const devices = yield* database.use((db) =>
          db
            .select()
            .from(contractsDevices)
            .where(eq(contractsDevices.householdId, householdId))
            .orderBy(asc(contractsDevices.name), asc(contractsDevices.id)),
        );
        const maintenance = yield* database.use((db) =>
          db
            .select()
            .from(contractsMaintenance)
            .where(eq(contractsMaintenance.householdId, householdId))
            .orderBy(asc(contractsMaintenance.nextDueOn), asc(contractsMaintenance.id)),
        );
        const photos = yield* database.use((db) =>
          db
            .select()
            .from(contractsPhotos)
            .where(eq(contractsPhotos.householdId, householdId))
            .orderBy(asc(contractsPhotos.createdAt), asc(contractsPhotos.id)),
        );
        return {
          contracts: contracts.map((row) => toContractDto(row, photos)),
          devices: devices.map((row) => toDeviceDto(row, photos, maintenance)),
        };
      });

      const load = Effect.fnUntraced(function* (householdId: string, contractId: string) {
        const row = (yield* database.use((db) =>
          db
            .select()
            .from(contractsContracts)
            .where(and(eq(contractsContracts.id, contractId), eq(contractsContracts.householdId, householdId)))
            .limit(1),
        ))[0];
        if (row === undefined) return yield* new NotFound();
        const photos = yield* database.use((db) =>
          db
            .select()
            .from(contractsPhotos)
            .where(eq(contractsPhotos.contractId, contractId))
            .orderBy(asc(contractsPhotos.createdAt), asc(contractsPhotos.id)),
        );
        return toContractDto(row, photos);
      });

      const create = Effect.fn("Contracts.create")(function* (householdId: string, input: CreateContractRequest) {
        const now = yield* Clock.currentTimeMillis;
        const row = {
          id: crypto.randomUUID(),
          householdId,
          name: input.name,
          provider: textOrNull(input.provider) ?? null,
          category: input.category,
          amountCents: input.amountCents ?? null,
          interval: input.interval,
          customerNumber: textOrNull(input.customerNumber) ?? null,
          termEnd: input.termEnd ?? null,
          noticeValue: input.noticeValue,
          noticeUnit: input.noticeUnit,
          renewalMonths: input.renewalMonths,
          endsOn: input.endsOn ?? null,
          notes: textOrNull(input.notes) ?? null,
          createdAt: now,
          updatedAt: now,
        };
        yield* database.use((db) => db.insert(contractsContracts).values(row));
        return toContractDto(row, []);
      });

      const update = Effect.fn("Contracts.update")(function* (
        householdId: string,
        contractId: string,
        input: UpdateContractRequest,
      ) {
        yield* load(householdId, contractId);
        const updatedAt = yield* Clock.currentTimeMillis;
        yield* database.use((db) =>
          db
            .update(contractsContracts)
            .set({
              ...input,
              provider: textOrNull(input.provider),
              customerNumber: textOrNull(input.customerNumber),
              notes: textOrNull(input.notes),
              updatedAt,
            })
            .where(and(eq(contractsContracts.id, contractId), eq(contractsContracts.householdId, householdId))),
        );
        return yield* load(householdId, contractId);
      });

      const remove = Effect.fn("Contracts.remove")(function* (householdId: string, contractId: string) {
        const removed = yield* database.use((db) =>
          db
            .delete(contractsContracts)
            .where(and(eq(contractsContracts.id, contractId), eq(contractsContracts.householdId, householdId)))
            .returning({ id: contractsContracts.id }),
        );
        if (removed.length === 0) return yield* new NotFound();
      });

      return Contracts.of({ overview, create, update, remove });
    }),
  );
}
