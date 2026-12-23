/**
 * When a contract has to be cancelled, what it costs and what a device needs next. Pure, on `YYYY-MM-DD` text; `today` is
 * always the caller's.
 */
import { type CalendarDateString, addCalendarDays, addCalendarMonths } from "../../core/dates.ts";
import type { Contract, ContractDevice, ContractInterval, ContractOverviewResponse } from "./schemas.ts";

export type ContractTermState =
  /** Runs until somebody cancels, at any time (no term, or the monthly extension after the first one). */
  | "open"
  /** Extends itself at `termEnd` unless cancelled by `cancelBy`. */
  | "renews"
  /** Ends by itself at `termEnd`. */
  | "ends"
  /** Cancelled, still running until `termEnd`. */
  | "cancelled"
  /** Over. */
  | "ended";

export interface ContractTerm {
  readonly state: ContractTermState;
  /** The last day of the term the next decision is about. */
  readonly termEnd: CalendarDateString | null;
  /** The last day to cancel (`renews` only). */
  readonly cancelBy: CalendarDateString | null;
  /** The last day of the term after it, if nobody cancels (`renews` only). */
  readonly nextTermEnd: CalendarDateString | null;
}

type TermFields = Pick<Contract, "termEnd" | "noticeValue" | "noticeUnit" | "renewalMonths" | "endsOn">;

/** The last day the notice may arrive for a term that ends on `termEnd`. */
export function contractCancelBy(
  contract: Pick<Contract, "noticeValue" | "noticeUnit">,
  termEnd: CalendarDateString,
): CalendarDateString {
  return contract.noticeUnit === "weeks"
    ? addCalendarDays(termEnd, -7 * contract.noticeValue)
    : addCalendarMonths(termEnd, -contract.noticeValue);
}

/**
 * Where the contract stands today. A renewing contract rolls on from its known term end until the day to cancel lies ahead.
 * An extension by a single month (what German law allows after the first term of a consumer contract) is no deadline:
 * from then on the contract is `open`, or it would ask for a decision every month.
 */
export function contractTerm(contract: TermFields, today: CalendarDateString): ContractTerm {
  if (contract.endsOn !== null) {
    const state = contract.endsOn < today ? "ended" : "cancelled";
    return { state, termEnd: contract.endsOn, cancelBy: null, nextTermEnd: null };
  }
  const first = contract.termEnd;
  if (first === null) return { state: "open", termEnd: null, cancelBy: null, nextTermEnd: null };
  if (contract.renewalMonths === 0) {
    return { state: first < today ? "ended" : "ends", termEnd: first, cancelBy: null, nextTermEnd: null };
  }
  // Always counted from the known end, so a 31st survives a February.
  const endOf = (term: number) => addCalendarMonths(first, term * contract.renewalMonths);
  let term = 0;
  while (contractCancelBy(contract, endOf(term)) < today) {
    if (contract.renewalMonths === 1) return { state: "open", termEnd: null, cancelBy: null, nextTermEnd: null };
    term += 1;
  }
  const termEnd = endOf(term);
  return { state: "renews", termEnd, cancelBy: contractCancelBy(contract, termEnd), nextTermEnd: endOf(term + 1) };
}

/** What "Ist gekündigt" suggests as the last day: the current term's end, or today plus the notice. */
export function contractSuggestedEnd(contract: TermFields, today: CalendarDateString): CalendarDateString {
  const { termEnd } = contractTerm({ ...contract, endsOn: null }, today);
  if (termEnd !== null) return termEnd;
  return contract.noticeUnit === "weeks"
    ? addCalendarDays(today, 7 * contract.noticeValue)
    : addCalendarMonths(today, contract.noticeValue);
}

const PAYMENTS_PER_YEAR: Record<ContractInterval, number> = { monthly: 12, quarterly: 4, halfYearly: 2, yearly: 1 };

/** What one contract costs in a year, in cents. */
export function contractYearlyCents(contract: Pick<Contract, "amountCents" | "interval">): number {
  return (contract.amountCents ?? 0) * PAYMENTS_PER_YEAR[contract.interval];
}

/** What every contract that still runs costs: the year exactly, the month rounded to the cent. */
export function contractCosts(
  contracts: readonly Contract[],
  today: CalendarDateString,
): { yearlyCents: number; monthlyCents: number } {
  const yearlyCents = contracts
    .filter((contract) => contractTerm(contract, today).state !== "ended")
    .reduce((sum, contract) => sum + contractYearlyCents(contract), 0);
  return { yearlyCents, monthlyCents: Math.round(yearlyCents / 12) };
}

/** The last day of the warranty, or `null` when the purchase date or the length is unknown. */
export function contractWarrantyUntil(
  device: Pick<ContractDevice, "purchasedOn" | "warrantyMonths">,
): CalendarDateString | null {
  if (device.purchasedOn === null || device.warrantyMonths === null) return null;
  return addCalendarMonths(device.purchasedOn, device.warrantyMonths);
}

export interface ContractDeadline {
  readonly id: string;
  readonly kind: "cancel" | "end" | "warranty" | "maintenance";
  readonly date: CalendarDateString;
  /** The contract's or the device's name; for `maintenance` what has to be done. */
  readonly title: string;
  /** The device of a `maintenance` or `warranty` deadline, else the provider. */
  readonly of: string | null;
  readonly contractId: string | null;
  readonly deviceId: string | null;
}

/**
 * Everything with a date that somebody has to act on or know about, by day: the day to cancel, the end of a contract that
 * ends, the end of a warranty, maintenance. Only maintenance can lie in the past: it stays due until it is done.
 */
export function contractDeadlines(
  { contracts, devices }: ContractOverviewResponse,
  today: CalendarDateString,
): ContractDeadline[] {
  const deadlines: ContractDeadline[] = [];
  for (const contract of contracts) {
    const term = contractTerm(contract, today);
    const of = { title: contract.name, of: contract.provider, contractId: contract.id, deviceId: null };
    if (term.state === "renews" && term.cancelBy !== null) {
      deadlines.push({ id: `cancel:${contract.id}`, kind: "cancel", date: term.cancelBy, ...of });
    } else if ((term.state === "ends" || term.state === "cancelled") && term.termEnd !== null) {
      deadlines.push({ id: `end:${contract.id}`, kind: "end", date: term.termEnd, ...of });
    }
  }
  for (const device of devices) {
    const of = { of: device.name, contractId: null, deviceId: device.id };
    const until = contractWarrantyUntil(device);
    if (until !== null && until >= today) {
      deadlines.push({ id: `warranty:${device.id}`, kind: "warranty", date: until, title: device.name, ...of });
    }
    for (const job of device.maintenance) {
      deadlines.push({
        id: `maintenance:${job.id}`,
        kind: "maintenance",
        date: job.nextDueOn,
        title: job.title,
        ...of,
      });
    }
  }
  return deadlines.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.title.localeCompare(b.title)));
}
