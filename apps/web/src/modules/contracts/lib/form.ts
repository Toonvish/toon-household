/** The two forms' drafts: text as typed, under the request's field names. */
import {
  parseGermanAmount,
  type Contract,
  type ContractCategory,
  type ContractDevice,
  type ContractDeviceCategory,
  type ContractInterval,
} from "@toon/shared";
import { translate } from "@/lib/i18n";
import type { FieldErrors } from "@/lib/validation";

/** `3995` -> `"39,95"`: what the field starts with, never display text. */
export function centsToText(cents: number | null): string {
  if (cents === null) return "";
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, "0")}`;
}

const textToCents = (text: string) => (text.trim() === "" ? null : parseGermanAmount(text));
const amountErrors = (field: string, text: string): FieldErrors =>
  text.trim() !== "" && parseGermanAmount(text) === null ? { [field]: translate("common.form.invalidAmount") } : {};

export interface ContractDraft {
  name: string;
  provider: string;
  category: ContractCategory;
  amountCents: string;
  interval: ContractInterval;
  customerNumber: string;
  termEnd: string;
  /** `"1:months"`: one select for the number and its unit. */
  notice: string;
  renewalMonths: string;
  notes: string;
}

export function contractDraft(contract?: Contract): ContractDraft {
  return {
    name: contract?.name ?? "",
    provider: contract?.provider ?? "",
    category: contract?.category ?? "insurance",
    amountCents: centsToText(contract?.amountCents ?? null),
    interval: contract?.interval ?? "monthly",
    customerNumber: contract?.customerNumber ?? "",
    termEnd: contract?.termEnd ?? "",
    notice: contract ? `${contract.noticeValue}:${contract.noticeUnit}` : "1:months",
    renewalMonths: String(contract?.renewalMonths ?? 12),
    notes: contract?.notes ?? "",
  };
}

export function contractBody({ notice, ...draft }: ContractDraft) {
  const [value, unit] = notice.split(":");
  return {
    ...draft,
    amountCents: textToCents(draft.amountCents),
    termEnd: draft.termEnd || null,
    noticeValue: Number(value),
    noticeUnit: unit,
    renewalMonths: Number(draft.renewalMonths),
  };
}

export const contractDraftErrors = (draft: ContractDraft) => amountErrors("amountCents", draft.amountCents);

export interface DeviceDraft {
  name: string;
  category: ContractDeviceCategory;
  model: string;
  location: string;
  purchasedOn: string;
  priceCents: string;
  warrantyMonths: string;
  serialNumber: string;
  notes: string;
}

export function deviceDraft(device?: ContractDevice): DeviceDraft {
  return {
    name: device?.name ?? "",
    category: device?.category ?? "appliance",
    model: device?.model ?? "",
    location: device?.location ?? "",
    purchasedOn: device?.purchasedOn ?? "",
    priceCents: centsToText(device?.priceCents ?? null),
    warrantyMonths: device ? String(device.warrantyMonths ?? 0) : "24",
    serialNumber: device?.serialNumber ?? "",
    notes: device?.notes ?? "",
  };
}

export function deviceBody(draft: DeviceDraft) {
  return {
    ...draft,
    purchasedOn: draft.purchasedOn || null,
    priceCents: textToCents(draft.priceCents),
    warrantyMonths: Number(draft.warrantyMonths) || null,
  };
}

export const deviceDraftErrors = (draft: DeviceDraft) => amountErrors("priceCents", draft.priceCents);

/** The offered values, plus the stored one when it is another. */
export function withCurrent(offered: readonly string[], current: string): string[] {
  return offered.includes(current) ? [...offered] : [...offered, current];
}
