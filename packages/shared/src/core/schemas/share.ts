/**
 * Share links (ADR 0023): a secret address that shows one thing of a household to anybody who has it, without an account.
 * What a visitor may do is the module's business: a recipe is read, a note is edited.
 */
import { Schema, type Types } from "effect";
import { Str } from "./checks.ts";
import { IsoDateSchema } from "./common.ts";

/** The secret of a link: 32 random bytes in base64url. Anything else is refused before the database is asked. */
export const SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Where the pages behind the links live: `/shared/<module>/<token>`. */
export const SHARED_PATH_PREFIX = "/shared";

export const ShareLinkSchema = Schema.Struct({
  /** The whole address, ready to send. */
  url: Str,
  createdAt: IsoDateSchema,
});
export type ShareLink = Types.DeepMutable<typeof ShareLinkSchema.Type>;

/** GET and POST `…/share` of a recipe or a note; `null` while it is not shared. */
export const ShareLinkResponseSchema = Schema.Struct({ share: Schema.NullOr(ShareLinkSchema) });
export type ShareLinkResponse = Types.DeepMutable<typeof ShareLinkResponseSchema.Type>;
