/** The contracts module's display, Heute and form logic. */
import { describe, expect, test } from "bun:test";
import {
  CreateContractDeviceRequestSchema,
  CreateContractRequestSchema,
  type Contract,
  type ContractDevice,
} from "@toon/shared";
import { validate } from "@/lib/validation";
import { dayItemsOf } from "./day-items";
import { soonDeadlines, termLabel } from "./display";
import {
  centsToText,
  contractBody,
  contractDraft,
  contractDraftErrors,
  deviceBody,
  deviceDraft,
  deviceDraftErrors,
  withCurrent,
} from "./form";

const TODAY = "2026-12-23";
const ISO = "2026-01-01T00:00:00.000Z";
const contract: Contract = {
  id: "c1",
  name: "Glasfaser",
  provider: null,
  category: "internet",
  amountCents: 3995,
  interval: "monthly",
  customerNumber: null,
  termEnd: "2027-01-31",
  noticeValue: 1,
  noticeUnit: "months",
  renewalMonths: 12,
  endsOn: null,
  notes: null,
  photos: [],
  createdAt: ISO,
  updatedAt: ISO,
};
const device: ContractDevice = {
  id: "d1",
  name: "Heizung",
  category: "heating",
  model: null,
  location: null,
  purchasedOn: null,
  priceCents: null,
  warrantyMonths: null,
  serialNumber: null,
  notes: null,
  photos: [],
  maintenance: [
    { id: "m1", title: "Entlüften", intervalMonths: 12, nextDueOn: "2026-12-01", lastDoneOn: null },
    { id: "m2", title: "Wartung", intervalMonths: 12, nextDueOn: "2027-06-01", lastDoneOn: null },
  ],
  createdAt: ISO,
  updatedAt: ISO,
};
const overview = { contracts: [contract], devices: [device] };

describe("Heute", () => {
  test("soonDeadlines: what is overdue and the next 30 days", () => {
    expect(soonDeadlines(overview, TODAY).map(({ id }) => id)).toEqual(["maintenance:m1", "cancel:c1"]);
  });

  test("dayItemsOf: only the days asked for, each with its link", () => {
    expect(dayItemsOf(overview, TODAY, "2026-12-30")).toEqual([]);
    expect(dayItemsOf(overview, TODAY, "2026-12-31")).toMatchObject([
      {
        date: "2026-12-31",
        title: "Glasfaser kündigen",
        to: "/contracts/list/$contractId",
        params: { contractId: "c1" },
      },
    ]);
  });
});

test("termLabel says what matters about the term", () => {
  const label = (patch: Partial<Contract>) => termLabel({ ...contract, ...patch }, TODAY);
  expect(label({})).toBe("kündbar bis 31. Dez.");
  expect(label({ termEnd: null })).toBe("jederzeit kündbar");
  expect(label({ endsOn: "2027-08-30" })).toMatch(/^endet am 30\. Aug\./);
  expect(label({ endsOn: "2026-11-30" })).toMatch(/30\. Nov\./);
});

describe("the forms", () => {
  test("a price as text and back", () => {
    expect([null, 0, 5, 3995, 100_000].map(centsToText)).toEqual(["", "0,00", "0,05", "39,95", "1000,00"]);
    for (const cents of [0, 5, 3995, 123_456_78]) {
      expect(contractBody({ ...contractDraft(contract), amountCents: centsToText(cents) }).amountCents).toBe(cents);
    }
  });

  test("a stored contract survives an unchanged form", () => {
    const { id: _id, photos: _photos, endsOn: _endsOn, createdAt: _c, updatedAt: _u, ...fields } = contract;
    const result = validate(CreateContractRequestSchema, contractBody(contractDraft(contract)));
    expect(result.errors).toBeNull();
    expect({ ...fields, provider: "", customerNumber: "", notes: "" }).toEqual(result.data as never);
  });

  test("an empty new form asks for the name only; a price that is no number is named", () => {
    expect(Object.keys(validate(CreateContractRequestSchema, contractBody(contractDraft())).errors ?? {})).toEqual([
      "name",
    ]);
    expect(Object.keys(validate(CreateContractDeviceRequestSchema, deviceBody(deviceDraft())).errors ?? {})).toEqual([
      "name",
    ]);
    expect(contractDraftErrors({ ...contractDraft(), amountCents: "viel" })).toHaveProperty("amountCents");
    expect(contractDraftErrors(contractDraft())).toEqual({});
    expect(deviceDraftErrors({ ...deviceDraft(), priceCents: "viel" })).toHaveProperty("priceCents");
  });

  test("no warranty is null, not 0 months", () => {
    expect(deviceDraft().warrantyMonths).toBe("24");
    expect(deviceBody(deviceDraft(device)).warrantyMonths).toBeNull();
    expect(deviceBody({ ...deviceDraft(device), warrantyMonths: "36" }).warrantyMonths).toBe(36);
  });

  test("withCurrent adds a stored value the select does not offer", () => {
    expect(withCurrent(["1", "2"], "2")).toEqual(["1", "2"]);
    expect(withCurrent(["1", "2"], "7")).toEqual(["1", "2", "7"]);
  });
});
