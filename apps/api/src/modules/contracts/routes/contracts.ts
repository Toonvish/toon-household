import { CreateContractRequestSchema, UpdateContractRequestSchema } from "@toon/shared";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { CurrentMembership } from "../../../http/context.ts";
import { UNINTERRUPTIBLE } from "../../../http/middleware.ts";
import { jsonBody } from "../../../http/request.ts";
import { created, json, noContent } from "../../../http/response.ts";
import { Contracts } from "../services/contracts.service.ts";
import { ContractPhotos } from "../services/photos.service.ts";
import { ContractsApi } from "./contracts.api.ts";
import { photoForm } from "./form.ts";

export const contractsHandlers = HttpApiBuilder.group(ContractsApi, "contracts.contracts", (handlers) =>
  handlers
    /** GET /overview — every contract and device with photos and maintenance, by name. */
    .handle(
      "overview",
      Effect.fn("contracts.contracts.overview")(function* () {
        const contracts = yield* Contracts;
        const { householdId } = yield* CurrentMembership;
        return json(yield* contracts.overview(householdId));
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /contracts — 201. */
    .handle(
      "create",
      Effect.fn("contracts.contracts.create")(function* () {
        const body = yield* jsonBody(CreateContractRequestSchema);
        const contracts = yield* Contracts;
        const { householdId } = yield* CurrentMembership;
        const contract = yield* contracts.create(householdId, body);
        return created(contract, `/api/households/${householdId}/contracts/contracts/${contract.id}`);
      }),
      UNINTERRUPTIBLE,
    )
    /** PATCH /contracts/:contractId — any field; `{ endsOn }` marks it cancelled or running again. */
    .handle(
      "update",
      Effect.fn("contracts.contracts.update")(function* ({ params }) {
        const body = yield* jsonBody(UpdateContractRequestSchema);
        const contracts = yield* Contracts;
        const { householdId } = yield* CurrentMembership;
        return json(yield* contracts.update(householdId, params.contractId, body));
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "remove",
      Effect.fn("contracts.contracts.remove")(function* ({ params }) {
        const contracts = yield* Contracts;
        const { householdId } = yield* CurrentMembership;
        yield* contracts.remove(householdId, params.contractId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    )
    /** POST /contracts/:contractId/photos — multipart `file`, max 15 MB, type sniffed; 201. */
    .handle(
      "addPhoto",
      Effect.fn("contracts.contracts.addPhoto")(function* ({ params }) {
        const photos = yield* ContractPhotos;
        const { householdId } = yield* CurrentMembership;
        const photo = yield* photos.add(householdId, { contractId: params.contractId }, yield* photoForm());
        return created(
          photo,
          `/api/households/${householdId}/contracts/contracts/${params.contractId}/photos/${photo.id}`,
        );
      }),
      UNINTERRUPTIBLE,
    )
    .handle(
      "removePhoto",
      Effect.fn("contracts.contracts.removePhoto")(function* ({ params }) {
        const photos = yield* ContractPhotos;
        const { householdId } = yield* CurrentMembership;
        yield* photos.remove(householdId, { contractId: params.contractId }, params.photoId);
        return noContent();
      }),
      UNINTERRUPTIBLE,
    ),
);
