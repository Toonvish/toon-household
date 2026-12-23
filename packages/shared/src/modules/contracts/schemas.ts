/**
 * The contracts module's wire contract. One read, `GET …/contracts/overview`, carries everything: a household has dozens of
 * contracts and devices, never thousands, and every screen, Heute and the status line read the same cache entry.
 */
import { Schema, type Types } from "effect";
import { Enum, Int, Str, keyed, max, maxLength, min, minLength, partial, trim } from "../../core/schemas/checks.ts";
import { IdSchema, IsoDateSchema } from "../../core/schemas/common.ts";
import { hasNoControlChars } from "../../core/schemas/user.ts";
import { isAcceptedDate } from "../../core/dates.ts";
import {
  CONTRACT_CATEGORIES,
  CONTRACT_DEVICE_CATEGORIES,
  CONTRACT_INTERVALS,
  CONTRACT_LIMITS,
  CONTRACT_NOTICE_UNITS,
} from "./limits.ts";

const DateText = Str.check(keyed(isAcceptedDate, "server.contracts.invalidDate"));
const oneLine = (length: number) =>
  Str.pipe(trim).check(maxLength(length), keyed(hasNoControlChars, "server.validation.noControlChars"));
const Name = Str.pipe(trim).check(
  minLength(1),
  maxLength(CONTRACT_LIMITS.nameMax),
  keyed(hasNoControlChars, "server.validation.noControlChars"),
);
const Line = Schema.optional(Schema.NullOr(oneLine(CONTRACT_LIMITS.lineMax)));
const Notes = Schema.optional(Schema.NullOr(Str.pipe(trim).check(maxLength(CONTRACT_LIMITS.notesMax))));
const Amount = Schema.optional(Schema.NullOr(Int.check(min(0), max(CONTRACT_LIMITS.amountMax))));
const Day = Schema.optional(Schema.NullOr(DateText));
const Months = Int.check(min(1), max(CONTRACT_LIMITS.monthsMax));

export const ContractCategorySchema = Enum(CONTRACT_CATEGORIES);
export type ContractCategory = Types.DeepMutable<typeof ContractCategorySchema.Type>;

export const ContractIntervalSchema = Enum(CONTRACT_INTERVALS);
export type ContractInterval = Types.DeepMutable<typeof ContractIntervalSchema.Type>;

export const ContractNoticeUnitSchema = Enum(CONTRACT_NOTICE_UNITS);
export type ContractNoticeUnit = Types.DeepMutable<typeof ContractNoticeUnitSchema.Type>;

export const ContractDeviceCategorySchema = Enum(CONTRACT_DEVICE_CATEGORIES);
export type ContractDeviceCategory = Types.DeepMutable<typeof ContractDeviceCategorySchema.Type>;

/** A photo of a paper; both URLs are signed (`apps/api/src/lib/uploadUrls.ts`). */
export const ContractPhotoSchema = Schema.Struct({
  id: IdSchema,
  url: Str,
  thumbnailUrl: Schema.NullOr(Str),
});
export type ContractPhoto = Types.DeepMutable<typeof ContractPhotoSchema.Type>;

export const ContractSchema = Schema.Struct({
  id: IdSchema,
  name: Str,
  provider: Schema.NullOr(Str),
  category: ContractCategorySchema,
  amountCents: Schema.NullOr(Int),
  interval: ContractIntervalSchema,
  customerNumber: Schema.NullOr(Str),
  /** The end of the first (or any known) term; `null` is open-ended. The current one is `contractTerm`'s. */
  termEnd: Schema.NullOr(Str),
  noticeValue: Int,
  noticeUnit: ContractNoticeUnitSchema,
  /** Months a term is extended by when nobody cancels; 0: the contract simply ends. */
  renewalMonths: Int,
  /** Cancelled: the last day. `null` while it runs. */
  endsOn: Schema.NullOr(Str),
  notes: Schema.NullOr(Str),
  photos: Schema.Array(ContractPhotoSchema),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});
export type Contract = Types.DeepMutable<typeof ContractSchema.Type>;

export const ContractMaintenanceSchema = Schema.Struct({
  id: IdSchema,
  title: Str,
  intervalMonths: Int,
  nextDueOn: Str,
  lastDoneOn: Schema.NullOr(Str),
});
export type ContractMaintenance = Types.DeepMutable<typeof ContractMaintenanceSchema.Type>;

export const ContractDeviceSchema = Schema.Struct({
  id: IdSchema,
  name: Str,
  category: ContractDeviceCategorySchema,
  model: Schema.NullOr(Str),
  location: Schema.NullOr(Str),
  purchasedOn: Schema.NullOr(Str),
  priceCents: Schema.NullOr(Int),
  warrantyMonths: Schema.NullOr(Int),
  serialNumber: Schema.NullOr(Str),
  notes: Schema.NullOr(Str),
  photos: Schema.Array(ContractPhotoSchema),
  maintenance: Schema.Array(ContractMaintenanceSchema),
  createdAt: IsoDateSchema,
  updatedAt: IsoDateSchema,
});
export type ContractDevice = Types.DeepMutable<typeof ContractDeviceSchema.Type>;

export const ContractOverviewResponseSchema = Schema.Struct({
  contracts: Schema.Array(ContractSchema),
  devices: Schema.Array(ContractDeviceSchema),
});
export type ContractOverviewResponse = Types.DeepMutable<typeof ContractOverviewResponseSchema.Type>;

/* --------------------------------- requests ------------------------------- */

export const CreateContractRequestSchema = Schema.Struct({
  name: Name,
  provider: Line,
  category: ContractCategorySchema,
  amountCents: Amount,
  interval: ContractIntervalSchema,
  customerNumber: Line,
  termEnd: Day,
  noticeValue: Int.check(min(0), max(CONTRACT_LIMITS.noticeMax)),
  noticeUnit: ContractNoticeUnitSchema,
  renewalMonths: Int.check(min(0), max(CONTRACT_LIMITS.monthsMax)),
  endsOn: Day,
  notes: Notes,
});
export type CreateContractRequest = Types.DeepMutable<typeof CreateContractRequestSchema.Type>;

/** PATCH: an absent key stays, `null` clears. `{ endsOn }` alone marks the contract cancelled (or, with `null`, running). */
export const UpdateContractRequestSchema = partial(CreateContractRequestSchema);
export type UpdateContractRequest = Types.DeepMutable<typeof UpdateContractRequestSchema.Type>;

export const CreateContractDeviceRequestSchema = Schema.Struct({
  name: Name,
  category: ContractDeviceCategorySchema,
  model: Line,
  location: Line,
  purchasedOn: Day,
  priceCents: Amount,
  warrantyMonths: Schema.optional(Schema.NullOr(Months)),
  serialNumber: Line,
  notes: Notes,
});
export type CreateContractDeviceRequest = Types.DeepMutable<typeof CreateContractDeviceRequestSchema.Type>;

export const UpdateContractDeviceRequestSchema = partial(CreateContractDeviceRequestSchema);
export type UpdateContractDeviceRequest = Types.DeepMutable<typeof UpdateContractDeviceRequestSchema.Type>;

export const CreateContractMaintenanceRequestSchema = Schema.Struct({
  title: Name,
  intervalMonths: Months,
  nextDueOn: DateText,
});
export type CreateContractMaintenanceRequest = Types.DeepMutable<typeof CreateContractMaintenanceRequestSchema.Type>;

/** PATCH; "Erledigt" sends `{ lastDoneOn, nextDueOn }`, both from the client's today. */
export const UpdateContractMaintenanceRequestSchema = Schema.Struct({
  title: Schema.optional(Name),
  intervalMonths: Schema.optional(Months),
  nextDueOn: Schema.optional(DateText),
  lastDoneOn: Day,
});
export type UpdateContractMaintenanceRequest = Types.DeepMutable<typeof UpdateContractMaintenanceRequestSchema.Type>;
