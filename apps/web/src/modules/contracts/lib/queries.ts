/**
 * One persisted read under `["toon","household",<id>,"contracts","overview"]`; every write is online only and invalidates it
 * (`@/lib/online-write`).
 */
import { queryOptions, useQuery } from "@tanstack/react-query";
import { todayPlanDate } from "@toon/shared";
import type {
  CreateContractDeviceRequest,
  CreateContractMaintenanceRequest,
  CreateContractRequest,
  UpdateContractDeviceRequest,
  UpdateContractMaintenanceRequest,
  UpdateContractRequest,
} from "@toon/shared";
import { useOnlineMutation } from "@/lib/online-write";
import { STALE_TIME } from "@/lib/queries";
import { runPromise } from "@/lib/runtime";
import { useRequiredHouseholdId } from "@/lib/session";
import {
  ContractsApi,
  addMaintenance,
  addPhoto,
  createContract,
  createDevice,
  deleteContract,
  deleteDevice,
  deleteMaintenance,
  deletePhoto,
  updateContract,
  updateDevice,
  updateMaintenance,
  type PhotoOwner,
} from "./api";

export const contractsKeys = {
  all: (householdId: string) => ["toon", "household", householdId, "contracts"] as const,
  overview: (householdId: string) => ["toon", "household", householdId, "contracts", "overview"] as const,
};

export const contractsOverviewQuery = (householdId: string) =>
  queryOptions({
    queryKey: contractsKeys.overview(householdId),
    queryFn: ({ signal }) => runPromise(ContractsApi.fetchOverview(householdId), { signal }),
    staleTime: STALE_TIME.list,
    networkMode: "offlineFirst",
  });

/** What every screen of the module needs; `today` is the device's, read on every render. */
export function useContracts() {
  const householdId = useRequiredHouseholdId();
  return { householdId, today: todayPlanDate(), query: useQuery(contractsOverviewQuery(householdId)) };
}

function useContractsMutation<TVars, TData>(householdId: string, mutationFn: (vars: TVars) => Promise<TData>) {
  return useOnlineMutation(mutationFn, contractsKeys.all(householdId));
}

export const useCreateContract = (householdId: string) =>
  useContractsMutation(householdId, (body: CreateContractRequest) => createContract(householdId, body));

export const useUpdateContract = (householdId: string, contractId: string) =>
  useContractsMutation(householdId, (body: UpdateContractRequest) => updateContract(householdId, contractId, body));

export const useDeleteContract = (householdId: string) =>
  useContractsMutation(householdId, (contractId: string) => deleteContract(householdId, contractId));

export const useCreateDevice = (householdId: string) =>
  useContractsMutation(householdId, (body: CreateContractDeviceRequest) => createDevice(householdId, body));

export const useUpdateDevice = (householdId: string, deviceId: string) =>
  useContractsMutation(householdId, (body: UpdateContractDeviceRequest) => updateDevice(householdId, deviceId, body));

export const useDeleteDevice = (householdId: string) =>
  useContractsMutation(householdId, (deviceId: string) => deleteDevice(householdId, deviceId));

export const useAddMaintenance = (householdId: string, deviceId: string) =>
  useContractsMutation(householdId, (body: CreateContractMaintenanceRequest) =>
    addMaintenance(householdId, deviceId, body),
  );

export const useUpdateMaintenance = (householdId: string, deviceId: string) =>
  useContractsMutation(householdId, (vars: { id: string; body: UpdateContractMaintenanceRequest }) =>
    updateMaintenance(householdId, deviceId, vars.id, vars.body),
  );

export const useDeleteMaintenance = (householdId: string, deviceId: string) =>
  useContractsMutation(householdId, (id: string) => deleteMaintenance(householdId, deviceId, id));

/** Several pictures one after the other; the first refusal stops the rest, what is stored stays. */
export const useAddPhotos = (householdId: string, owner: PhotoOwner) =>
  useContractsMutation(householdId, async (files: readonly File[]) => {
    for (const file of files) await addPhoto(householdId, owner, file);
  });

export const useDeletePhoto = (householdId: string, owner: PhotoOwner) =>
  useContractsMutation(householdId, (photoId: string) => deletePhoto(householdId, owner, photoId));
