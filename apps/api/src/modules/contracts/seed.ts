/**
 * The contracts module's demo content for `bun run seed`, relative to the seed run's day: a contract whose notice is due in
 * eight days, one that is open-ended, one that is cancelled, and devices with a warranty and overdue maintenance. Idempotent:
 * a household that has any contract is left alone. The names are invented; German because it is content. The module is not
 * enabled here (the owner does that on Heute or Alle).
 */
import { addCalendarDays, addCalendarMonths } from "@toon/shared";
import { eq } from "drizzle-orm";
import { Clock, Console, DateTime, Effect } from "effect";
import { Database } from "../../db/database.ts";
import type { SeedDemoContext } from "../types.ts";
import {
  type ContractsContractRow,
  type ContractsDeviceRow,
  contractsContracts,
  contractsDevices,
  contractsMaintenance,
} from "./schema.ts";

export const seedContractsDemo = Effect.fn("contracts.seedDemo")(function* ({ householdId }: SeedDemoContext) {
  const database = yield* Database;
  const present = yield* database.use((db) =>
    db
      .select({ id: contractsContracts.id })
      .from(contractsContracts)
      .where(eq(contractsContracts.householdId, householdId))
      .limit(1),
  );
  if (present.length > 0) {
    yield* Console.log("[seed] contracts demo already present");
    return;
  }
  const now = yield* Clock.currentTimeMillis;
  const today = DateTime.formatIsoDate(DateTime.makeZonedUnsafe(yield* DateTime.now, { timeZone: "Europe/Berlin" }));

  const contract = (
    values: Pick<ContractsContractRow, "name" | "category" | "amountCents" | "interval"> &
      Partial<ContractsContractRow>,
  ): ContractsContractRow => ({
    id: crypto.randomUUID(),
    householdId,
    provider: null,
    customerNumber: null,
    termEnd: null,
    noticeValue: 1,
    noticeUnit: "months",
    renewalMonths: 12,
    endsOn: null,
    notes: null,
    createdAt: now,
    updatedAt: now,
    ...values,
  });
  const contracts = [
    contract({
      name: "Glasfaser 250",
      provider: "Stadtnetz",
      category: "internet",
      amountCents: 3995,
      interval: "monthly",
      termEnd: addCalendarMonths(addCalendarDays(today, 8), 1),
    }),
    contract({ name: "Strom", provider: "Ruhrwerke", category: "energy", amountCents: 9400, interval: "monthly" }),
    contract({
      name: "Hausrat",
      provider: "Muster-Versicherung",
      category: "insurance",
      amountCents: 12600,
      interval: "yearly",
      termEnd: addCalendarMonths(today, 9),
      noticeValue: 3,
    }),
    contract({
      name: "Fitnessstudio",
      category: "membership",
      amountCents: 2999,
      interval: "monthly",
      endsOn: addCalendarDays(today, 38),
    }),
  ];

  const device = (
    values: Pick<ContractsDeviceRow, "name" | "category"> & Partial<ContractsDeviceRow>,
  ): ContractsDeviceRow => ({
    id: crypto.randomUUID(),
    householdId,
    model: null,
    location: null,
    purchasedOn: null,
    priceCents: null,
    warrantyMonths: null,
    serialNumber: null,
    notes: null,
    createdAt: now,
    updatedAt: now,
    ...values,
  });
  const washer = device({
    name: "Waschmaschine",
    category: "appliance",
    location: "Keller",
    purchasedOn: addCalendarMonths(today, -15),
    priceCents: 74900,
    warrantyMonths: 24,
  });
  const smoke = device({ name: "Rauchmelder", category: "safety", location: "Alle Räume" });

  yield* database.transaction(
    Effect.gen(function* () {
      yield* database.use((db) => db.insert(contractsContracts).values(contracts));
      yield* database.use((db) => db.insert(contractsDevices).values([washer, smoke]));
      yield* database.use((db) =>
        db.insert(contractsMaintenance).values([
          {
            id: crypto.randomUUID(),
            householdId,
            deviceId: washer.id,
            title: "Flusensieb reinigen",
            intervalMonths: 3,
            nextDueOn: addCalendarDays(today, 40),
            lastDoneOn: null,
            createdAt: now,
          },
          {
            id: crypto.randomUUID(),
            householdId,
            deviceId: smoke.id,
            title: "Rauchmelder prüfen",
            intervalMonths: 12,
            nextDueOn: addCalendarDays(today, 5),
            lastDoneOn: null,
            createdAt: now,
          },
        ]),
      );
    }),
  );
  yield* Console.log(`[seed] contracts demo: ${contracts.length} contracts, 2 devices`);
});
