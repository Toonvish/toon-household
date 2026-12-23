/** Contracts and the module's one read; served at /api/households/:householdId/contracts/… (docs/API.md "Contracts module"). */
import { Schema } from "effect";
import { HttpApi, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { chain, householdModuleApi, RequireVerifiedEmail } from "../../../http/middleware.ts";

const params = { householdId: Schema.String };
const byId = { ...params, contractId: Schema.String };

export const ContractsGroup = HttpApiGroup.make("contracts.contracts")
  .add(
    /** GET /api/households/:householdId/contracts/overview */
    HttpApiEndpoint.get("overview", "/overview", { params }),
    /** POST /api/households/:householdId/contracts/contracts */
    HttpApiEndpoint.post("create", "/contracts", { params }),
    /** PATCH /api/households/:householdId/contracts/contracts/:contractId */
    HttpApiEndpoint.patch("update", "/contracts/:contractId", { params: byId }),
    /** DELETE /api/households/:householdId/contracts/contracts/:contractId */
    HttpApiEndpoint.delete("remove", "/contracts/:contractId", { params: byId }),
    /** POST /api/households/:householdId/contracts/contracts/:contractId/photos */
    HttpApiEndpoint.post("addPhoto", "/contracts/:contractId/photos", { params: byId }),
    /** DELETE /api/households/:householdId/contracts/contracts/:contractId/photos/:photoId */
    HttpApiEndpoint.delete("removePhoto", "/contracts/:contractId/photos/:photoId", {
      params: { ...byId, photoId: Schema.String },
    }),
  )
  .pipe(chain(RequireVerifiedEmail));

export const ContractsApi = householdModuleApi("contracts", HttpApi.make("contracts.contracts").add(ContractsGroup));
