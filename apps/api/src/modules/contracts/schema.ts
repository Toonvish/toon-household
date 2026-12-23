/**
 * Drizzle (SQLite) schema of the contracts module (`docs/modules/contracts.md`, ADR 0022). The rules are the calendar's: every
 * table, index and CHECK prefixed `contracts_`, text ids, integer milliseconds stamped by the services from the Clock,
 * dates as `YYYY-MM-DD` text, everything cascades from `households`. Money is integer cents.
 *
 * `users` and `households` come from `db/schema/core.ts` directly, never from `db/schema.ts` (a cycle).
 */
import type { ContractCategory, ContractDeviceCategory, ContractInterval, ContractNoticeUnit } from "@toon/shared";
import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { households } from "../../db/schema/core.ts";

const DATE_GLOB = "[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]";

export const contractsContracts = sqliteTable(
  "contracts_contracts",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    provider: text("provider"),
    category: text("category").$type<ContractCategory>().notNull(),
    amountCents: integer("amount_cents"),
    interval: text("interval").$type<ContractInterval>().notNull(),
    customerNumber: text("customer_number"),
    // The end of a known term; NULL is open-ended. The current term is computed (`contractTerm`), never stored.
    termEnd: text("term_end"),
    noticeValue: integer("notice_value").notNull(),
    noticeUnit: text("notice_unit").$type<ContractNoticeUnit>().notNull(),
    // 0: ends by itself.
    renewalMonths: integer("renewal_months").notNull(),
    // Cancelled: the last day.
    endsOn: text("ends_on"),
    notes: text("notes"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    index("contracts_contracts_household_idx").on(t.householdId),
    check("contracts_contracts_amount", sql`${t.amountCents} is null or ${t.amountCents} >= 0`),
    check("contracts_contracts_interval", sql`${t.interval} in ('monthly', 'quarterly', 'halfYearly', 'yearly')`),
    check("contracts_contracts_notice_unit", sql`${t.noticeUnit} in ('weeks', 'months')`),
    check("contracts_contracts_notice_value", sql`${t.noticeValue} >= 0`),
    check("contracts_contracts_renewal", sql`${t.renewalMonths} >= 0`),
    check("contracts_contracts_term_end", sql`${t.termEnd} is null or ${t.termEnd} glob ${sql.raw(`'${DATE_GLOB}'`)}`),
    check("contracts_contracts_ends_on", sql`${t.endsOn} is null or ${t.endsOn} glob ${sql.raw(`'${DATE_GLOB}'`)}`),
  ],
);
export type ContractsContractRow = typeof contractsContracts.$inferSelect;

export const contractsDevices = sqliteTable(
  "contracts_devices",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").$type<ContractDeviceCategory>().notNull(),
    model: text("model"),
    location: text("location"),
    purchasedOn: text("purchased_on"),
    priceCents: integer("price_cents"),
    warrantyMonths: integer("warranty_months"),
    serialNumber: text("serial_number"),
    notes: text("notes"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [
    index("contracts_devices_household_idx").on(t.householdId),
    check("contracts_devices_price", sql`${t.priceCents} is null or ${t.priceCents} >= 0`),
    check("contracts_devices_warranty", sql`${t.warrantyMonths} is null or ${t.warrantyMonths} >= 1`),
    check(
      "contracts_devices_purchased_on",
      sql`${t.purchasedOn} is null or ${t.purchasedOn} glob ${sql.raw(`'${DATE_GLOB}'`)}`,
    ),
  ],
);
export type ContractsDeviceRow = typeof contractsDevices.$inferSelect;

/** What a device needs again and again: the filter, the heating, the smoke detectors. */
export const contractsMaintenance = sqliteTable(
  "contracts_maintenance",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    deviceId: text("device_id")
      .notNull()
      .references(() => contractsDevices.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    intervalMonths: integer("interval_months").notNull(),
    nextDueOn: text("next_due_on").notNull(),
    lastDoneOn: text("last_done_on"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("contracts_maintenance_household_idx").on(t.householdId),
    index("contracts_maintenance_device_idx").on(t.deviceId),
    check("contracts_maintenance_interval", sql`${t.intervalMonths} >= 1`),
    check("contracts_maintenance_next_due_on", sql`${t.nextDueOn} glob ${sql.raw(`'${DATE_GLOB}'`)}`),
    check(
      "contracts_maintenance_last_done_on",
      sql`${t.lastDoneOn} is null or ${t.lastDoneOn} glob ${sql.raw(`'${DATE_GLOB}'`)}`,
    ),
  ],
);
export type ContractsMaintenanceRow = typeof contractsMaintenance.$inferSelect;

/** A photo of a contract's or a device's papers. `url` is the bare `/uploads/<file>`; the file goes with `uploads:gc`. */
export const contractsPhotos = sqliteTable(
  "contracts_photos",
  {
    id: text("id").primaryKey(),
    householdId: text("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    contractId: text("contract_id").references(() => contractsContracts.id, { onDelete: "cascade" }),
    deviceId: text("device_id").references(() => contractsDevices.id, { onDelete: "cascade" }),
    url: text("url").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("contracts_photos_household_idx").on(t.householdId),
    index("contracts_photos_contract_idx").on(t.contractId),
    index("contracts_photos_device_idx").on(t.deviceId),
    check("contracts_photos_owner", sql`(${t.contractId} is null) <> (${t.deviceId} is null)`),
  ],
);
export type ContractsPhotoRow = typeof contractsPhotos.$inferSelect;

export const contractsTables = { contractsContracts, contractsDevices, contractsMaintenance, contractsPhotos };
