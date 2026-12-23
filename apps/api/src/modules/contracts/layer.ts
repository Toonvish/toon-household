import { Layer } from "effect";
import { Contracts } from "./services/contracts.service.ts";
import { ContractDevices } from "./services/devices.service.ts";
import { ContractPhotos } from "./services/photos.service.ts";

/** Every service the contracts module provides (`src/modules/index.ts` `ModuleServices`). */
export type ContractsServices = Contracts | ContractDevices | ContractPhotos;

/** None of them needs another one. */
export function contractsLayer() {
  return Layer.mergeAll(Contracts.layer, ContractDevices.layer, ContractPhotos.layer);
}
