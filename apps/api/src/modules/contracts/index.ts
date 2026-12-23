/**
 * The contracts module's API manifest (SPEC §2, ADR 0022, `docs/modules/contracts.md`): contracts with their deadlines, devices
 * with warranty and maintenance, photos of both. No setup hook and no member hook: nothing here belongs to one person.
 */
import { Effect, Layer } from "effect";
import { Database } from "../../db/database.ts";
import type { ApiModule } from "../types.ts";
import { type ContractsServices, contractsLayer } from "./layer.ts";
import { contractsHouseholdApis, contractsHouseholdHandlers } from "./routes/index.ts";
import { contractsPhotos, contractsTables } from "./schema.ts";
import { seedContractsDemo } from "./seed.ts";

/** Every stored photo: `uploads:gc` deletes what is not listed here. */
const contractsUploadReferences = Effect.fn("ContractsModule.uploadReferences")(function* () {
  const database = yield* Database;
  const rows = yield* database.use((db) => db.select({ url: contractsPhotos.url }).from(contractsPhotos));
  return rows.map((row) => row.url);
});

export const contractsModule: ApiModule<ContractsServices> = {
  id: "contracts",
  householdApi: {
    get apis() {
      return contractsHouseholdApis();
    },
    handlers: Layer.suspend(() => contractsHouseholdHandlers()),
  },
  schema: contractsTables,
  layer: Layer.suspend(contractsLayer),
  seedDemo: (context) => seedContractsDemo(context),
  uploadReferences: () => contractsUploadReferences(),
};
