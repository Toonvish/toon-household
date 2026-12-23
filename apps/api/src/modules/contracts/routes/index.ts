import { Layer } from "effect";
import type { AnyHttpApi } from "../../types.ts";
import { ContractsApi } from "./contracts.api.ts";
import { contractsHandlers } from "./contracts.ts";
import { ContractDevicesApi } from "./devices.api.ts";
import { contractDevicesHandlers } from "./devices.ts";

/** The contracts module's household APIs, read lazily by the manifest (the import cycle, CLAUDE.md). */
export function contractsHouseholdApis(): ReadonlyArray<AnyHttpApi> {
  return [ContractsApi, ContractDevicesApi];
}

/** The handlers of every group of `contractsHouseholdApis()`. */
export function contractsHouseholdHandlers() {
  return Layer.mergeAll(contractsHandlers, contractDevicesHandlers);
}
