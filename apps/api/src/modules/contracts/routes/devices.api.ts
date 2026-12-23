/** Devices with maintenance and photos; served at /api/households/:householdId/contracts/devices (docs/API.md "Contracts module"). */
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { chain, householdModuleApi, RequireVerifiedEmail } from "../../../http/middleware.ts";

const params = { householdId: Schema.String };
const byId = { ...params, deviceId: Schema.String };
const byMaintenanceId = { ...byId, maintenanceId: Schema.String };

export const ContractDevicesGroup = HttpApiGroup.make("contracts.devices")
  .add(
    /** POST /api/households/:householdId/contracts/devices */
    HttpApiEndpoint.post("create", "/", { params }),
    /** PATCH /api/households/:householdId/contracts/devices/:deviceId */
    HttpApiEndpoint.patch("update", "/:deviceId", { params: byId }),
    /** DELETE /api/households/:householdId/contracts/devices/:deviceId */
    HttpApiEndpoint.delete("remove", "/:deviceId", { params: byId }),
    /** POST /api/households/:householdId/contracts/devices/:deviceId/maintenance */
    HttpApiEndpoint.post("addMaintenance", "/:deviceId/maintenance", { params: byId }),
    /** PATCH /api/households/:householdId/contracts/devices/:deviceId/maintenance/:maintenanceId */
    HttpApiEndpoint.patch("updateMaintenance", "/:deviceId/maintenance/:maintenanceId", { params: byMaintenanceId }),
    /** DELETE /api/households/:householdId/contracts/devices/:deviceId/maintenance/:maintenanceId */
    HttpApiEndpoint.delete("removeMaintenance", "/:deviceId/maintenance/:maintenanceId", { params: byMaintenanceId }),
    /** POST /api/households/:householdId/contracts/devices/:deviceId/photos */
    HttpApiEndpoint.post("addPhoto", "/:deviceId/photos", { params: byId }),
    /** DELETE /api/households/:householdId/contracts/devices/:deviceId/photos/:photoId */
    HttpApiEndpoint.delete("removePhoto", "/:deviceId/photos/:photoId", {
      params: { ...byId, photoId: Schema.String },
    }),
  )
  .prefix("/devices")
  .pipe(chain(RequireVerifiedEmail));

export const ContractDevicesApi = householdModuleApi(
  "contracts",
  HttpApi.make("contracts.devices").add(ContractDevicesGroup),
);
