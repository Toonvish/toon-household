import {
  CreateContractDeviceRequestSchema,
  CreateContractMaintenanceRequestSchema,
  UpdateContractDeviceRequestSchema,
  UpdateContractMaintenanceRequestSchema,
} from "@toon/shared";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { CurrentMembership } from "../../../http/context.ts";
import { UNINTERRUPTIBLE } from "../../../http/middleware.ts";
import { jsonBody } from "../../../http/request.ts";
import { created, json, noContent } from "../../../http/response.ts";
import { ContractDevices } from "../services/devices.service.ts";
import { ContractPhotos } from "../services/photos.service.ts";
import { ContractDevicesApi } from "./devices.api.ts";
import { photoForm } from "./form.ts";

const locationOf = (householdId: string, deviceId: string) =>
  `/api/households/${householdId}/contracts/devices/${deviceId}`;

export const contractDevicesHandlers = HttpApiBuilder.group(ContractDevicesApi, "contracts.devices", (handlers) =>
  handlers
    /** POST / — 201. */
    .handle(
      "create",
      Effect.fn("contracts.devices.create")(function* () {
        const body = yield* jsonBody(CreateContractDeviceRequestSchema);
        const devices = yield* ContractDevices;
        const { householdId } = yield* CurrentMembership;
        const device = yield* devices.create(householdId, body);
        return created(device, locationOf(householdId, device.id));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "update",
      Effect.fn("contracts.devices.update")(function* ({ params }) {
        const body = yield* jsonBody(UpdateContractDeviceRequestSchema);
        const devices = yield* ContractDevices;
        const { householdId } = yield* CurrentMembership;
        return json(yield* devices.update(householdId, params.deviceId, body));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "remove",
      Effect.fn("contracts.devices.remove")(function* ({ params }) {
        const devices = yield* ContractDevices;
        const { householdId } = yield* CurrentMembership;
        yield* devices.remove(householdId, params.deviceId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /:deviceId/maintenance — 201 with the whole device. */
    .handle(
      "addMaintenance",
      Effect.fn("contracts.devices.addMaintenance")(function* ({ params }) {
        const body = yield* jsonBody(CreateContractMaintenanceRequestSchema);
        const devices = yield* ContractDevices;
        const { householdId } = yield* CurrentMembership;
        const device = yield* devices.addMaintenance(householdId, params.deviceId, body);
        return created(device, locationOf(householdId, device.id));
      }),
      UNINTERRUPTIBLE,
    )
    /** PATCH /:deviceId/maintenance/:maintenanceId — edit, or "Erledigt" with both dates. */
    .handle(
      "updateMaintenance",
      Effect.fn("contracts.devices.updateMaintenance")(function* ({ params }) {
        const body = yield* jsonBody(UpdateContractMaintenanceRequestSchema);
        const devices = yield* ContractDevices;
        const { householdId } = yield* CurrentMembership;
        return json(yield* devices.updateMaintenance(householdId, params.deviceId, params.maintenanceId, body));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "removeMaintenance",
      Effect.fn("contracts.devices.removeMaintenance")(function* ({ params }) {
        const devices = yield* ContractDevices;
        const { householdId } = yield* CurrentMembership;
        yield* devices.removeMaintenance(householdId, params.deviceId, params.maintenanceId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /:deviceId/photos — multipart `file`, max 15 MB, type sniffed; 201. */
    .handle(
      "addPhoto",
      Effect.fn("contracts.devices.addPhoto")(function* ({ params }) {
        const photos = yield* ContractPhotos;
        const { householdId } = yield* CurrentMembership;
        const photo = yield* photos.add(householdId, { deviceId: params.deviceId }, yield* photoForm());
        return created(photo, `${locationOf(householdId, params.deviceId)}/photos/${photo.id}`);
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "removePhoto",
      Effect.fn("contracts.devices.removePhoto")(function* ({ params }) {
        const photos = yield* ContractPhotos;
        const { householdId } = yield* CurrentMembership;
        yield* photos.remove(householdId, { deviceId: params.deviceId }, params.photoId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    ),
);
