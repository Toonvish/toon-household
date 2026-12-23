/** The pantry module's API manifest (SPEC §2, ADR 0022, `docs/modules/pantry.md`): what is in stock, where and until when. */
import { Layer } from "effect";
import type { ApiModule } from "../types.ts";
import { type PantryServices, pantryLayer } from "./layer.ts";
import { pantryHouseholdApis, pantryHouseholdHandlers } from "./routes/index.ts";
import { pantryTables } from "./schema.ts";
import { seedPantryDemo } from "./seed.ts";

export const pantryModule: ApiModule<PantryServices> = {
  id: "pantry",
  householdApi: {
    get apis() {
      return pantryHouseholdApis();
    },
    handlers: Layer.suspend(() => pantryHouseholdHandlers()),
  },
  schema: pantryTables,
  layer: Layer.suspend(pantryLayer),
  seedDemo: (context) => seedPantryDemo(context),
};
