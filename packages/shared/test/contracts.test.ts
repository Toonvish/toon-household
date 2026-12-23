/** Deadlines, terms and costs of contracts and devices (`packages/shared/src/modules/contracts/terms.ts`). */
import { describe, expect, test } from "bun:test";
import {
  type Contract,
  type ContractDevice,
  contractCosts,
  contractDeadlines,
  contractSuggestedEnd,
  contractTerm,
  contractWarrantyUntil,
} from "../src/index.ts";

const TODAY = "2026-12-23";
const ISO = "2026-01-01T00:00:00.000Z";

const contract = (patch: Partial<Contract> = {}): Contract => ({
  id: "c1",
  name: "Glasfaser",
  provider: "Stadtnetz",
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
  ...patch,
});
const device = (patch: Partial<ContractDevice> = {}): ContractDevice => ({
  id: "d1",
  name: "Waschmaschine",
  category: "appliance",
  model: null,
  location: null,
  purchasedOn: "2025-09-23",
  priceCents: null,
  warrantyMonths: 24,
  serialNumber: null,
  notes: null,
  photos: [],
  maintenance: [],
  createdAt: ISO,
  updatedAt: ISO,
  ...patch,
});

describe("contractTerm", () => {
  test("a renewing contract asks for a decision by the notice before its term ends", () => {
    expect(contractTerm(contract(), TODAY)).toEqual({
      state: "renews",
      termEnd: "2027-01-31",
      cancelBy: "2026-12-31",
      nextTermEnd: "2028-01-31",
    });
  });

  test("the last day to cancel still counts; the day after, the next term is the question", () => {
    expect(contractTerm(contract(), "2026-12-31").cancelBy).toBe("2026-12-31");
    expect(contractTerm(contract(), "2027-01-01")).toMatchObject({ termEnd: "2028-01-31", cancelBy: "2027-12-31" });
  });

  test("a term years back rolls on, and a 31st survives the short months between", () => {
    const old = contract({ termEnd: "2020-08-31", renewalMonths: 6 });
    expect(contractTerm(old, TODAY)).toMatchObject({ termEnd: "2027-02-28", cancelBy: "2027-01-28" });
    expect(contractTerm(old, "2027-02-01")).toMatchObject({ termEnd: "2027-08-31", cancelBy: "2027-07-31" });
  });

  test("notice in weeks counts days", () => {
    expect(contractTerm(contract({ noticeValue: 6, noticeUnit: "weeks" }), "2026-12-01").cancelBy).toBe("2026-12-20");
  });

  test("a monthly extension after the first term is open, not a deadline every month", () => {
    const monthly = contract({ renewalMonths: 1 });
    expect(contractTerm(monthly, TODAY)).toMatchObject({ state: "renews", cancelBy: "2026-12-31" });
    expect(contractTerm(monthly, "2027-01-01")).toEqual({
      state: "open",
      termEnd: null,
      cancelBy: null,
      nextTermEnd: null,
    });
  });

  test("no term is open, no renewal ends, a last day is cancelled and then ended", () => {
    expect(contractTerm(contract({ termEnd: null }), TODAY).state).toBe("open");
    expect(contractTerm(contract({ renewalMonths: 0 }), TODAY)).toMatchObject({ state: "ends", termEnd: "2027-01-31" });
    expect(contractTerm(contract({ renewalMonths: 0 }), "2027-02-01").state).toBe("ended");
    expect(contractTerm(contract({ endsOn: TODAY }), TODAY).state).toBe("cancelled");
    expect(contractTerm(contract({ endsOn: "2026-12-22" }), TODAY).state).toBe("ended");
  });
});

test("contractSuggestedEnd: the term's end, or today plus the notice", () => {
  expect(contractSuggestedEnd(contract(), TODAY)).toBe("2027-01-31");
  expect(contractSuggestedEnd(contract({ endsOn: "2030-01-01" }), TODAY)).toBe("2027-01-31");
  expect(contractSuggestedEnd(contract({ termEnd: null }), TODAY)).toBe("2027-01-23");
  expect(contractSuggestedEnd(contract({ termEnd: null, noticeValue: 2, noticeUnit: "weeks" }), TODAY)).toBe(
    "2027-01-06",
  );
});

test("contractCosts: every rhythm as a year, ended ones left out, no price counts nothing", () => {
  const costs = contractCosts(
    [
      contract({ amountCents: 1000 }),
      contract({ amountCents: 1000, interval: "quarterly" }),
      contract({ amountCents: 1000, interval: "halfYearly" }),
      contract({ amountCents: 1000, interval: "yearly", endsOn: "2027-06-01" }),
      contract({ amountCents: null }),
      contract({ amountCents: 9999, endsOn: "2026-01-01" }),
    ],
    TODAY,
  );
  expect(costs).toEqual({ yearlyCents: 19_000, monthlyCents: 1583 });
});

test("contractWarrantyUntil needs the purchase day and the length", () => {
  expect(contractWarrantyUntil(device())).toBe("2027-09-23");
  expect(contractWarrantyUntil(device({ purchasedOn: "2024-02-29", warrantyMonths: 12 }))).toBe("2025-02-28");
  expect(contractWarrantyUntil(device({ purchasedOn: null }))).toBeNull();
  expect(contractWarrantyUntil(device({ warrantyMonths: null }))).toBeNull();
});

test("contractDeadlines: by day; overdue maintenance stays, a finished warranty and an open contract have none", () => {
  const job = (id: string, nextDueOn: string) => ({
    id,
    title: `Job ${id}`,
    intervalMonths: 3,
    nextDueOn,
    lastDoneOn: null,
  });
  const deadlines = contractDeadlines(
    {
      contracts: [
        contract(),
        contract({ id: "c2", name: "Fitness", endsOn: "2027-01-30" }),
        contract({ id: "c3", termEnd: null }),
        contract({ id: "c4", endsOn: "2026-01-30" }),
      ],
      devices: [
        device({ maintenance: [job("m1", "2026-12-01"), job("m2", "2027-02-01")] }),
        device({ id: "d2", purchasedOn: "2020-01-01" }),
      ],
    },
    TODAY,
  );
  expect(deadlines.map(({ id, date }) => [id, date])).toEqual([
    ["maintenance:m1", "2026-12-01"],
    ["cancel:c1", "2026-12-31"],
    ["end:c2", "2027-01-30"],
    ["maintenance:m2", "2027-02-01"],
    ["warranty:d1", "2027-09-23"],
  ]);
  expect(deadlines[0]).toMatchObject({ title: "Job m1", of: "Waschmaschine", deviceId: "d1", contractId: null });
});
