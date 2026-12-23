/**
 * The contracts module's requests (docs/API.md "Contracts module") on the core helpers of `@/lib/api`: one read, and writes
 * that answer the whole contract or device. The exported functions are `Promise` facades over `runPromise`.
 */
import {
  ContractDeviceSchema,
  ContractOverviewResponseSchema,
  ContractPhotoSchema,
  ContractSchema,
  type Contract,
  type ContractDevice,
  type ContractPhoto,
  type CreateContractDeviceRequest,
  type CreateContractMaintenanceRequest,
  type CreateContractRequest,
  type UpdateContractDeviceRequest,
  type UpdateContractMaintenanceRequest,
  type UpdateContractRequest,
} from "@toon/shared";
import { getJson, seg, sendForm, sendJson, sendVoid } from "@/lib/api";
import { runPromise } from "@/lib/runtime";

function path(householdId: string, ...segments: string[]): string {
  return `/api/households/${seg(householdId)}/contracts/${segments.join("/")}`;
}

/** Whose photos: exactly one of the two. */
export type PhotoOwner = { readonly contractId: string } | { readonly deviceId: string };

function photosPath(householdId: string, owner: PhotoOwner, ...rest: string[]): string {
  return "contractId" in owner
    ? path(householdId, "contracts", seg(owner.contractId), "photos", ...rest)
    : path(householdId, "devices", seg(owner.deviceId), "photos", ...rest);
}

export const ContractsApi = {
  fetchOverview: (householdId: string) => getJson(ContractOverviewResponseSchema, path(householdId, "overview")),

  createContract: (householdId: string, body: CreateContractRequest) =>
    sendJson("POST", ContractSchema, path(householdId, "contracts"), body),
  updateContract: (householdId: string, contractId: string, body: UpdateContractRequest) =>
    sendJson("PATCH", ContractSchema, path(householdId, "contracts", seg(contractId)), body),
  deleteContract: (householdId: string, contractId: string) =>
    sendVoid("DELETE", path(householdId, "contracts", seg(contractId))),

  createDevice: (householdId: string, body: CreateContractDeviceRequest) =>
    sendJson("POST", ContractDeviceSchema, path(householdId, "devices"), body),
  updateDevice: (householdId: string, deviceId: string, body: UpdateContractDeviceRequest) =>
    sendJson("PATCH", ContractDeviceSchema, path(householdId, "devices", seg(deviceId)), body),
  deleteDevice: (householdId: string, deviceId: string) =>
    sendVoid("DELETE", path(householdId, "devices", seg(deviceId))),

  addMaintenance: (householdId: string, deviceId: string, body: CreateContractMaintenanceRequest) =>
    sendJson("POST", ContractDeviceSchema, path(householdId, "devices", seg(deviceId), "maintenance"), body),
  updateMaintenance: (
    householdId: string,
    deviceId: string,
    maintenanceId: string,
    body: UpdateContractMaintenanceRequest,
  ) =>
    sendJson(
      "PATCH",
      ContractDeviceSchema,
      path(householdId, "devices", seg(deviceId), "maintenance", seg(maintenanceId)),
      body,
    ),
  deleteMaintenance: (householdId: string, deviceId: string, maintenanceId: string) =>
    sendVoid("DELETE", path(householdId, "devices", seg(deviceId), "maintenance", seg(maintenanceId))),

  addPhoto: (householdId: string, owner: PhotoOwner, file: File) =>
    sendForm(ContractPhotoSchema, photosPath(householdId, owner), file),
  deletePhoto: (householdId: string, owner: PhotoOwner, photoId: string) =>
    sendVoid("DELETE", photosPath(householdId, owner, seg(photoId))),
} as const;

export function createContract(householdId: string, body: CreateContractRequest): Promise<Contract> {
  return runPromise(ContractsApi.createContract(householdId, body));
}
export function updateContract(householdId: string, id: string, body: UpdateContractRequest): Promise<Contract> {
  return runPromise(ContractsApi.updateContract(householdId, id, body));
}
export function deleteContract(householdId: string, id: string): Promise<void> {
  return runPromise(ContractsApi.deleteContract(householdId, id));
}
export function createDevice(householdId: string, body: CreateContractDeviceRequest): Promise<ContractDevice> {
  return runPromise(ContractsApi.createDevice(householdId, body));
}
export function updateDevice(
  householdId: string,
  id: string,
  body: UpdateContractDeviceRequest,
): Promise<ContractDevice> {
  return runPromise(ContractsApi.updateDevice(householdId, id, body));
}
export function deleteDevice(householdId: string, id: string): Promise<void> {
  return runPromise(ContractsApi.deleteDevice(householdId, id));
}
export function addMaintenance(
  householdId: string,
  deviceId: string,
  body: CreateContractMaintenanceRequest,
): Promise<ContractDevice> {
  return runPromise(ContractsApi.addMaintenance(householdId, deviceId, body));
}
export function updateMaintenance(
  householdId: string,
  deviceId: string,
  maintenanceId: string,
  body: UpdateContractMaintenanceRequest,
): Promise<ContractDevice> {
  return runPromise(ContractsApi.updateMaintenance(householdId, deviceId, maintenanceId, body));
}
export function deleteMaintenance(householdId: string, deviceId: string, maintenanceId: string): Promise<void> {
  return runPromise(ContractsApi.deleteMaintenance(householdId, deviceId, maintenanceId));
}
export function addPhoto(householdId: string, owner: PhotoOwner, file: File): Promise<ContractPhoto> {
  return runPromise(ContractsApi.addPhoto(householdId, owner, file));
}
export function deletePhoto(householdId: string, owner: PhotoOwner, photoId: string): Promise<void> {
  return runPromise(ContractsApi.deletePhoto(householdId, owner, photoId));
}
