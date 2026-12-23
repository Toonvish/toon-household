/** The contracts module's wire contract (ADR 0022); `schema-golden-coverage.test.ts` wants a row here for every schema. */
import { describe, expect, test } from "bun:test";
import {
  CONTRACT_LIMITS,
  ContractCategorySchema,
  ContractDeviceCategorySchema,
  ContractDeviceSchema,
  ContractIntervalSchema,
  ContractMaintenanceSchema,
  ContractNoticeUnitSchema,
  ContractOverviewResponseSchema,
  ContractPhotoSchema,
  ContractSchema,
  CreateContractDeviceRequestSchema,
  CreateContractMaintenanceRequestSchema,
  type CreateContractRequest,
  CreateContractRequestSchema,
  UpdateContractDeviceRequestSchema,
  UpdateContractMaintenanceRequestSchema,
  UpdateContractRequestSchema,
} from "../src/index.ts";
import { testSchemaCases } from "./support/cases.ts";
import { parse } from "./support/schema.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const ISO = "2026-12-23T10:00:00.000Z";
const photo = { id: ID, url: "/uploads/a.jpg?exp=1&sig=x", thumbnailUrl: null };
const contract = {
  id: ID,
  name: "Strom",
  provider: null,
  category: "energy",
  amountCents: 9400,
  interval: "monthly",
  customerNumber: null,
  termEnd: null,
  noticeValue: 1,
  noticeUnit: "months",
  renewalMonths: 0,
  endsOn: null,
  notes: null,
  photos: [photo],
  createdAt: ISO,
  updatedAt: ISO,
};
const job = { id: ID, title: "Filter", intervalMonths: 3, nextDueOn: "2027-02-01", lastDoneOn: null };
const device = {
  id: ID,
  name: "Waschmaschine",
  category: "appliance",
  model: null,
  location: "Keller",
  purchasedOn: "2025-09-23",
  priceCents: 74900,
  warrantyMonths: 24,
  serialNumber: null,
  notes: null,
  photos: [],
  maintenance: [job],
  createdAt: ISO,
  updatedAt: ISO,
};
const create: CreateContractRequest = {
  name: "Strom",
  category: "energy",
  interval: "monthly",
  noticeValue: 1,
  noticeUnit: "months",
  renewalMonths: 12,
};
const createDevice = { name: "Waschmaschine", category: "appliance" };
const createJob = { title: "Filter", intervalMonths: 3, nextDueOn: "2027-02-01" };

const CASES = {
  ContractCategorySchema: { schema: ContractCategorySchema, ok: ["insurance", "other"], bad: ["", "gym", null] },
  ContractIntervalSchema: { schema: ContractIntervalSchema, ok: ["monthly", "halfYearly"], bad: ["weekly", 1] },
  ContractNoticeUnitSchema: { schema: ContractNoticeUnitSchema, ok: ["weeks", "months"], bad: ["days"] },
  ContractDeviceCategorySchema: { schema: ContractDeviceCategorySchema, ok: ["safety"], bad: ["energy"] },
  ContractPhotoSchema: { schema: ContractPhotoSchema, ok: [photo], bad: [{ ...photo, id: "x" }, { id: ID }] },
  ContractSchema: {
    schema: ContractSchema,
    ok: [contract, { ...contract, endsOn: "2027-01-30", amountCents: null }],
    bad: [
      { ...contract, photos: null },
      { ...contract, noticeValue: 1.5 },
    ],
  },
  ContractMaintenanceSchema: { schema: ContractMaintenanceSchema, ok: [job], bad: [{ ...job, title: null }] },
  ContractDeviceSchema: { schema: ContractDeviceSchema, ok: [device], bad: [{ ...device, maintenance: undefined }] },
  ContractOverviewResponseSchema: {
    schema: ContractOverviewResponseSchema,
    ok: [
      { contracts: [], devices: [] },
      { contracts: [contract], devices: [device] },
    ],
    bad: [{ contracts: [] }, { contracts: [device], devices: [] }],
  },
  CreateContractRequestSchema: {
    schema: CreateContractRequestSchema,
    ok: [
      create,
      { ...create, amountCents: 0, termEnd: "2027-01-31", endsOn: null, provider: null, notes: "a\nb" },
      { ...create, amountCents: CONTRACT_LIMITS.amountMax, noticeValue: 0, renewalMonths: 0 },
    ],
    bad: [
      { ...create, name: "   " },
      { ...create, name: "a\nb" },
      { ...create, name: "x".repeat(CONTRACT_LIMITS.nameMax + 1) },
      { ...create, amountCents: -1 },
      { ...create, amountCents: 12.5 },
      { ...create, amountCents: CONTRACT_LIMITS.amountMax + 1 },
      { ...create, termEnd: "2027-02-30" },
      { ...create, termEnd: "" },
      { ...create, noticeValue: CONTRACT_LIMITS.noticeMax + 1 },
      { ...create, renewalMonths: undefined },
    ],
  },
  UpdateContractRequestSchema: {
    schema: UpdateContractRequestSchema,
    ok: [{}, { endsOn: "2027-01-30" }, { endsOn: null }, { name: "Neu" }],
    bad: [{ endsOn: "bald" }, { name: "" }, { category: "gym" }],
  },
  CreateContractDeviceRequestSchema: {
    schema: CreateContractDeviceRequestSchema,
    ok: [createDevice, { ...createDevice, warrantyMonths: 24, purchasedOn: "2025-09-23", priceCents: 1 }],
    bad: [
      { ...createDevice, warrantyMonths: 0 },
      { ...createDevice, warrantyMonths: CONTRACT_LIMITS.monthsMax + 1 },
      { ...createDevice, serialNumber: "a\tb" },
      { name: "x" },
    ],
  },
  UpdateContractDeviceRequestSchema: {
    schema: UpdateContractDeviceRequestSchema,
    ok: [{}, { warrantyMonths: null }],
    bad: [{ warrantyMonths: "24" }],
  },
  CreateContractMaintenanceRequestSchema: {
    schema: CreateContractMaintenanceRequestSchema,
    ok: [createJob],
    bad: [
      { ...createJob, intervalMonths: 0 },
      { ...createJob, nextDueOn: null },
      { ...createJob, title: " " },
    ],
  },
  UpdateContractMaintenanceRequestSchema: {
    schema: UpdateContractMaintenanceRequestSchema,
    ok: [{}, { lastDoneOn: "2026-12-23", nextDueOn: "2027-03-23" }, { lastDoneOn: null }],
    bad: [{ nextDueOn: null }, { lastDoneOn: "gestern" }],
  },
};

describe("contracts schemas", () => {
  testSchemaCases(CASES);

  test("lines are trimmed, notes keep their line breaks", () => {
    expect(
      parse(CreateContractRequestSchema, { ...create, name: "  Strom ", provider: " A ", notes: " a\nb " }),
    ).toEqual({ ...create, name: "Strom", provider: "A", notes: "a\nb" });
  });
});
