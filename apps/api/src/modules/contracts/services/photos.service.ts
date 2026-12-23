/**
 * `ContractPhotos`: photos of a contract's or a device's papers, stored through the core's `Uploads` (type sniffed, 15 MB,
 * signed URLs). The owner and the room are checked BEFORE the file is written, so a refused photo leaves no file. Removing a
 * photo removes the row; `uploads:gc` deletes the file nobody references any more.
 */
import { CONTRACT_LIMITS, type ContractPhoto } from "@toon/shared";
import { and, count, eq } from "drizzle-orm";
import { Clock, Context, Effect, Layer } from "effect";
import { Uploads, type UploadRefusal } from "../../../core/services/media/uploads.ts";
import { Database } from "../../../db/database.ts";
import { ApiFailure, type DatabaseError, NotFound } from "../../../lib/errors.ts";
import { normalizeStoredUploadUrl } from "../../../lib/uploadUrls.ts";
import { contractsContracts, contractsDevices, contractsPhotos } from "../schema.ts";
import { toPhotoDto } from "./mappers.ts";

/** Whose photo: exactly one of the two. */
export type PhotoOwner = { readonly contractId: string } | { readonly deviceId: string };

export class ContractPhotos extends Context.Service<
  ContractPhotos,
  {
    readonly add: (
      householdId: string,
      owner: PhotoOwner,
      form: FormData,
    ) => Effect.Effect<ContractPhoto, NotFound | ApiFailure | UploadRefusal | DatabaseError>;
    readonly remove: (
      householdId: string,
      owner: PhotoOwner,
      photoId: string,
    ) => Effect.Effect<void, NotFound | DatabaseError>;
  }
>()("toon/api/modules/contracts/services/photos.service/ContractPhotos") {
  static readonly layer = Layer.effect(
    this,
    Effect.gen(function* () {
      const database = yield* Database;
      const uploads = yield* Uploads;

      const ofOwner = (householdId: string, owner: PhotoOwner) =>
        and(
          eq(contractsPhotos.householdId, householdId),
          "contractId" in owner
            ? eq(contractsPhotos.contractId, owner.contractId)
            : eq(contractsPhotos.deviceId, owner.deviceId),
        );

      const assertOwner = Effect.fnUntraced(function* (householdId: string, owner: PhotoOwner) {
        const found = yield* database.use((db) =>
          "contractId" in owner
            ? db
                .select({ id: contractsContracts.id })
                .from(contractsContracts)
                .where(
                  and(eq(contractsContracts.id, owner.contractId), eq(contractsContracts.householdId, householdId)),
                )
            : db
                .select({ id: contractsDevices.id })
                .from(contractsDevices)
                .where(and(eq(contractsDevices.id, owner.deviceId), eq(contractsDevices.householdId, householdId))),
        );
        if (found.length === 0) return yield* new NotFound();
      });

      const add = Effect.fn("ContractPhotos.add")(function* (householdId: string, owner: PhotoOwner, form: FormData) {
        yield* assertOwner(householdId, owner);
        const total = (yield* database.use((db) =>
          db.select({ value: count() }).from(contractsPhotos).where(ofOwner(householdId, owner)),
        ))[0]?.value;
        if ((total ?? 0) >= CONTRACT_LIMITS.photosMax) {
          return yield* new ApiFailure({
            status: 409,
            code: "contracts_photo_limit",
            text: "server.contracts.photoLimit",
          });
        }
        const upload = yield* uploads.storeUploadedImage(form);
        const row = {
          id: crypto.randomUUID(),
          householdId,
          contractId: "contractId" in owner ? owner.contractId : null,
          deviceId: "deviceId" in owner ? owner.deviceId : null,
          url: normalizeStoredUploadUrl(upload.url),
          createdAt: yield* Clock.currentTimeMillis,
        };
        yield* database.use((db) => db.insert(contractsPhotos).values(row));
        return toPhotoDto(row);
      });

      const remove = Effect.fn("ContractPhotos.remove")(function* (
        householdId: string,
        owner: PhotoOwner,
        photoId: string,
      ) {
        const removed = yield* database.use((db) =>
          db
            .delete(contractsPhotos)
            .where(and(eq(contractsPhotos.id, photoId), ofOwner(householdId, owner)))
            .returning({ id: contractsPhotos.id }),
        );
        if (removed.length === 0) return yield* new NotFound();
      });

      return ContractPhotos.of({ add, remove });
    }),
  );
}
