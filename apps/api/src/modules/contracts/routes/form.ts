import { Effect } from "effect";
import { webRequest } from "../../../http/request.ts";
import { BadRequest } from "../../../lib/errors.ts";

/** The multipart body of a photo upload; a body that is no form is the client's mistake, not a 500. */
export const photoForm = Effect.fnUntraced(function* () {
  const request = yield* webRequest;
  return yield* Effect.tryPromise({
    try: () => request.formData() as Promise<FormData>,
    catch: () => new BadRequest({ text: { key: "server.recipes.noFileInField", values: { field: "file" } } }),
  });
});
