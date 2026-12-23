/**
 * `ContractDevices`: the household's devices and what they need regularly. A maintenance row is addressed through its device,
 * and both lookups filter by the household (D8). "Erledigt" is an update with the two dates the client computed.
 */
import type {
  ContractDevice,
  CreateContractDeviceRequest,
  CreateContractMaintenanceRequest,
  UpdateContractDeviceRequest,
  UpdateContractMaintenanceRequest,
} from "@toon/shared";
import { and, asc, eq } from "drizzle-orm";
import { Clock, Context, Effect, Layer } from "effect";
import { Database } from "../../../db/database.ts";
import { type DatabaseError, NotFound } from "../../../lib/errors.ts";
import { contractsDevices, contractsMaintenance, contractsPhotos } from "../schema.ts";
import { textOrNull, toDeviceDto } from "./mappers.ts";

type DeviceResult = Effect.Effect<ContractDevice, NotFound | DatabaseError>;

export class ContractDevices extends Context.Service<
  ContractDevices,
  {
    readonly create: (
      householdId: string,
      input: CreateContractDeviceRequest,
    ) => Effect.Effect<ContractDevice, DatabaseError>;
    readonly update: (householdId: string, deviceId: string, input: UpdateContractDeviceRequest) => DeviceResult;
    readonly remove: (householdId: string, deviceId: string) => Effect.Effect<void, NotFound | DatabaseError>;
    /** Every maintenance write answers the whole device. */
    readonly addMaintenance: (
      householdId: string,
      deviceId: string,
      input: CreateContractMaintenanceRequest,
    ) => DeviceResult;
    readonly updateMaintenance: (
      householdId: string,
      deviceId: string,
      maintenanceId: string,
      input: UpdateContractMaintenanceRequest,
    ) => DeviceResult;
    readonly removeMaintenance: (
      householdId: string,
      deviceId: string,
      maintenanceId: string,
    ) => Effect.Effect<void, NotFound | DatabaseError>;
  }
>()("toon/api/modules/contracts/services/devices.service/ContractDevices") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const database = yield* Database;

      const load = Effect.fnUntraced(function* (householdId: string, deviceId: string) {
        const row = (yield* database.use((db) =>
          db
            .select()
            .from(contractsDevices)
            .where(and(eq(contractsDevices.id, deviceId), eq(contractsDevices.householdId, householdId)))
            .limit(1),
        ))[0];
        if (row === undefined) return yield* new NotFound();
        const maintenance = yield* database.use((db) =>
          db
            .select()
            .from(contractsMaintenance)
            .where(eq(contractsMaintenance.deviceId, deviceId))
            .orderBy(asc(contractsMaintenance.nextDueOn), asc(contractsMaintenance.id)),
        );
        const photos = yield* database.use((db) =>
          db
            .select()
            .from(contractsPhotos)
            .where(eq(contractsPhotos.deviceId, deviceId))
            .orderBy(asc(contractsPhotos.createdAt), asc(contractsPhotos.id)),
        );
        return toDeviceDto(row, photos, maintenance);
      });

      const ofMaintenance = (householdId: string, deviceId: string, maintenanceId: string) =>
        and(
          eq(contractsMaintenance.id, maintenanceId),
          eq(contractsMaintenance.deviceId, deviceId),
          eq(contractsMaintenance.householdId, householdId),
        );

      const create = Effect.fn("ContractDevices.create")(function* (
        householdId: string,
        input: CreateContractDeviceRequest,
      ) {
        const now = yield* Clock.currentTimeMillis;
        const row = {
          id: crypto.randomUUID(),
          householdId,
          name: input.name,
          category: input.category,
          model: textOrNull(input.model) ?? null,
          location: textOrNull(input.location) ?? null,
          purchasedOn: input.purchasedOn ?? null,
          priceCents: input.priceCents ?? null,
          warrantyMonths: input.warrantyMonths ?? null,
          serialNumber: textOrNull(input.serialNumber) ?? null,
          notes: textOrNull(input.notes) ?? null,
          createdAt: now,
          updatedAt: now,
        };
        yield* database.use((db) => db.insert(contractsDevices).values(row));
        return toDeviceDto(row, [], []);
      });

      const update = Effect.fn("ContractDevices.update")(function* (
        householdId: string,
        deviceId: string,
        input: UpdateContractDeviceRequest,
      ) {
        yield* load(householdId, deviceId);
        const updatedAt = yield* Clock.currentTimeMillis;
        yield* database.use((db) =>
          db
            .update(contractsDevices)
            .set({
              ...input,
              model: textOrNull(input.model),
              location: textOrNull(input.location),
              serialNumber: textOrNull(input.serialNumber),
              notes: textOrNull(input.notes),
              updatedAt,
            })
            .where(and(eq(contractsDevices.id, deviceId), eq(contractsDevices.householdId, householdId))),
        );
        return yield* load(householdId, deviceId);
      });

      const remove = Effect.fn("ContractDevices.remove")(function* (householdId: string, deviceId: string) {
        const removed = yield* database.use((db) =>
          db
            .delete(contractsDevices)
            .where(and(eq(contractsDevices.id, deviceId), eq(contractsDevices.householdId, householdId)))
            .returning({ id: contractsDevices.id }),
        );
        if (removed.length === 0) return yield* new NotFound();
      });

      const addMaintenance = Effect.fn("ContractDevices.addMaintenance")(function* (
        householdId: string,
        deviceId: string,
        input: CreateContractMaintenanceRequest,
      ) {
        yield* load(householdId, deviceId);
        const createdAt = yield* Clock.currentTimeMillis;
        yield* database.use((db) =>
          db
            .insert(contractsMaintenance)
            .values({ ...input, id: crypto.randomUUID(), householdId, deviceId, lastDoneOn: null, createdAt }),
        );
        return yield* load(householdId, deviceId);
      });

      const updateMaintenance = Effect.fn("ContractDevices.updateMaintenance")(function* (
        householdId: string,
        deviceId: string,
        maintenanceId: string,
        input: UpdateContractMaintenanceRequest,
      ) {
        const where = ofMaintenance(householdId, deviceId, maintenanceId);
        const found = yield* database.use((db) =>
          db.select({ id: contractsMaintenance.id }).from(contractsMaintenance).where(where).limit(1),
        );
        if (found.length === 0) return yield* new NotFound();
        if (Object.values(input).some((value) => value !== undefined)) {
          yield* database.use((db) => db.update(contractsMaintenance).set(input).where(where));
        }
        return yield* load(householdId, deviceId);
      });

      const removeMaintenance = Effect.fn("ContractDevices.removeMaintenance")(function* (
        householdId: string,
        deviceId: string,
        maintenanceId: string,
      ) {
        const removed = yield* database.use((db) =>
          db
            .delete(contractsMaintenance)
            .where(ofMaintenance(householdId, deviceId, maintenanceId))
            .returning({ id: contractsMaintenance.id }),
        );
        if (removed.length === 0) return yield* new NotFound();
      });

      return ContractDevices.of({ create, update, remove, addMaintenance, updateMaintenance, removeMaintenance });
    }),
  );
}
