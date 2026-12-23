import type { Contract, ContractDevice, ContractMaintenance, ContractPhoto } from "@toon/shared";
import { thumbnailUrlFor } from "../../../core/services/media/thumbnails.ts";
import { toIso } from "../../../lib/http.ts";
import { signUploadUrl } from "../../../lib/uploadUrls.ts";
import type {
  ContractsContractRow,
  ContractsDeviceRow,
  ContractsMaintenanceRow,
  ContractsPhotoRow,
} from "../schema.ts";

export function toPhotoDto(row: ContractsPhotoRow): ContractPhoto {
  return { id: row.id, url: signUploadUrl(row.url), thumbnailUrl: signUploadUrl(thumbnailUrlFor(row.url)) };
}

export function toContractDto(row: ContractsContractRow, photos: readonly ContractsPhotoRow[]): Contract {
  return {
    id: row.id,
    name: row.name,
    provider: row.provider,
    category: row.category,
    amountCents: row.amountCents,
    interval: row.interval,
    customerNumber: row.customerNumber,
    termEnd: row.termEnd,
    noticeValue: row.noticeValue,
    noticeUnit: row.noticeUnit,
    renewalMonths: row.renewalMonths,
    endsOn: row.endsOn,
    notes: row.notes,
    photos: photos.filter((photo) => photo.contractId === row.id).map(toPhotoDto),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export function toMaintenanceDto(row: ContractsMaintenanceRow): ContractMaintenance {
  return {
    id: row.id,
    title: row.title,
    intervalMonths: row.intervalMonths,
    nextDueOn: row.nextDueOn,
    lastDoneOn: row.lastDoneOn,
  };
}

export function toDeviceDto(
  row: ContractsDeviceRow,
  photos: readonly ContractsPhotoRow[],
  maintenance: readonly ContractsMaintenanceRow[],
): ContractDevice {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    model: row.model,
    location: row.location,
    purchasedOn: row.purchasedOn,
    priceCents: row.priceCents,
    warrantyMonths: row.warrantyMonths,
    serialNumber: row.serialNumber,
    notes: row.notes,
    photos: photos.filter((photo) => photo.deviceId === row.id).map(toPhotoDto),
    maintenance: maintenance.filter((job) => job.deviceId === row.id).map(toMaintenanceDto),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

/** An emptied field is no value; an absent one stays absent (drizzle leaves an `undefined` column alone). */
export function textOrNull(value: string | null | undefined): string | null | undefined {
  return value === "" ? null : value;
}
